/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

type Preset = Record<string, any> & {
    name?: string;
    timestamp?: number;
    __lolcordSync?: {
        id: string;
        updatedAt: number;
        baseUpdatedAt?: number;
    };
};

type Tombstones = Record<string, number>;

const MAIN_PREFIX = "ProfilePresets_v2_Main:";
const SERVER_PREFIX = "ProfilePresets_v2_Server:";
const TOMBSTONE_PREFIX = "LolcordProfileSetsTombstones_v1:";

export function getProfileSetTombstoneKey(userId: string) {
    return `${TOMBSTONE_PREFIX}${userId}`;
}

function stableId(preset: Preset) {
    const source = JSON.stringify([
        preset.name ?? "",
        preset.timestamp ?? 0,
        preset.avatarDataUrl ?? null,
        preset.bannerDataUrl ?? null,
        preset.bio ?? null,
        contentFingerprint(preset)
    ]);
    let hash = 2166136261;
    for (let i = 0; i < source.length; i++) {
        hash ^= source.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return `legacy-${(hash >>> 0).toString(36)}`;
}

function withoutSyncMetadata(preset: Preset) {
    const { __lolcordSync: _metadata, ...data } = preset;
    return data;
}

function contentFingerprint(preset: Preset) {
    const source = JSON.stringify(withoutSyncMetadata(preset));
    let hash = 2166136261;
    for (let i = 0; i < source.length; i++) {
        hash ^= source.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
}

export function prepareProfileSetsForSave(
    current: any[],
    previous: any[] = [],
    tombstones: Tombstones = {},
    now = Date.now()
): { presets: Preset[]; tombstones: Tombstones; } {
    const previousById = new Map(
        previous.filter(p => p.__lolcordSync?.id).map(p => [p.__lolcordSync!.id, p])
    );
    const next = current.map(preset => {
        const id = preset.__lolcordSync?.id ?? stableId(preset);
        const old = previousById.get(id);
        const changed = old && JSON.stringify(withoutSyncMetadata(old)) !== JSON.stringify(withoutSyncMetadata(preset));
        return {
            ...preset,
            __lolcordSync: {
                id,
                updatedAt: changed
                    ? Math.max(now, (old.__lolcordSync?.updatedAt ?? 0) + 1)
                    : (preset.__lolcordSync?.updatedAt ?? old?.__lolcordSync?.updatedAt ?? preset.timestamp ?? now),
                baseUpdatedAt: changed
                    ? old.__lolcordSync?.updatedAt ?? 0
                    : preset.__lolcordSync?.baseUpdatedAt ?? old?.__lolcordSync?.baseUpdatedAt ?? 0
            }
        };
    });

    const activeIds = new Set(next.map(p => p.__lolcordSync!.id));
    for (const old of previous) {
        const id = old.__lolcordSync?.id;
        if (id && !activeIds.has(id))
            tombstones[id] = Math.max(tombstones[id] ?? 0, now, (old.__lolcordSync?.updatedAt ?? 0) + 1);
    }

    return { presets: next, tombstones };
}

function normalizeForMerge(presets: Preset[]) {
    return presets.map(preset => preset.__lolcordSync?.id ? preset : {
        ...preset,
        __lolcordSync: { id: stableId(preset), updatedAt: preset.timestamp ?? 0 }
    });
}

function mergePresetLists(local: Preset[], remote: Preset[]) {
    const merged = new Map<string, Preset>();
    for (const preset of [...normalizeForMerge(local), ...normalizeForMerge(remote)]) {
        const id = preset.__lolcordSync?.id;
        if (!id) continue;
        const existing = merged.get(id);
        if (!existing) {
            merged.set(id, preset);
            continue;
        }

        const existingFingerprint = contentFingerprint(existing);
        const incomingFingerprint = contentFingerprint(preset);
        if (existingFingerprint === incomingFingerprint) {
            if ((preset.__lolcordSync?.updatedAt ?? 0) > (existing.__lolcordSync?.updatedAt ?? 0))
                merged.set(id, preset);
            continue;
        }

        const existingTime = existing.__lolcordSync?.updatedAt ?? 0;
        const incomingTime = preset.__lolcordSync?.updatedAt ?? 0;
        const incomingDescendsFromExisting = preset.__lolcordSync?.baseUpdatedAt === existingTime;
        const existingDescendsFromIncoming = existing.__lolcordSync?.baseUpdatedAt === incomingTime;
        if (incomingDescendsFromExisting || existingDescendsFromIncoming) {
            merged.set(id, incomingDescendsFromExisting ? preset : existing);
            continue;
        }

        const winner = incomingTime > existingTime ? preset : existing;
        const loser = winner === preset ? existing : preset;
        merged.set(id, winner);

        // Both edits diverged from a common revision. Keep the losing edit as a
        // separate preset rather than silently discarding an offline change.
        const conflictId = id + "-conflict-" + contentFingerprint(loser);
        if (!merged.has(conflictId)) {
            merged.set(conflictId, {
                ...loser,
                name: (loser.name ?? "Profile") + " (conflict copy)",
                __lolcordSync: {
                    id: conflictId,
                    updatedAt: loser.__lolcordSync?.updatedAt ?? 0,
                    baseUpdatedAt: loser.__lolcordSync?.baseUpdatedAt ?? 0
                }
            });
        }
    }
    return [...merged.values()];
}

export function mergeProfileSetsDataStoreEntries(
    localEntries: [IDBValidKey, any][],
    remoteEntries: [IDBValidKey, any][]
): [IDBValidKey, any][] {
    const local = new Map(localEntries);
    const remote = new Map(remoteEntries);
    const merged = new Map(remote);

    const profileKeys = new Set(
        [...local.keys(), ...remote.keys()]
            .filter((key): key is string => typeof key === "string" && (key.startsWith(MAIN_PREFIX) || key.startsWith(SERVER_PREFIX)))
    );

    for (const key of profileKeys) {
        const localPresets = Array.isArray(local.get(key)) ? local.get(key) as Preset[] : [];
        const remotePresets = Array.isArray(remote.get(key)) ? remote.get(key) as Preset[] : [];
        const localTombstones = local.get(getProfileSetTombstoneKey(key.slice(key.lastIndexOf(":") + 1))) as Tombstones | undefined;
        const remoteTombstones = remote.get(getProfileSetTombstoneKey(key.slice(key.lastIndexOf(":") + 1))) as Tombstones | undefined;
        const tombstones = { ...(localTombstones ?? {}) };
        for (const [id, deletedAt] of Object.entries(remoteTombstones ?? {}))
            tombstones[id] = Math.max(tombstones[id] ?? 0, deletedAt);

        const presets = mergePresetLists(localPresets, remotePresets)
            .filter(preset => (tombstones[preset.__lolcordSync!.id] ?? 0) < (preset.__lolcordSync?.updatedAt ?? 0));

        merged.set(key, presets);
        merged.set(getProfileSetTombstoneKey(key.slice(key.lastIndexOf(":") + 1)), tombstones);
    }

    // Preserve local-only Profile Sets keys that are not present in the remote snapshot.
    for (const [key, value] of local) {
        if ((typeof key === "string" && (key.startsWith(MAIN_PREFIX) || key.startsWith(SERVER_PREFIX))) && !merged.has(key))
            merged.set(key, value);
    }

    return [...merged.entries()];
}
