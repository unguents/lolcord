/*
 * Vencord, a modification for Discord's desktop app
 * Copyright (c) 2022 Vendicated and contributors
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { app } from "electron";
import { copyFileSync, cpSync, existsSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

const suffix = IS_DEV ? "dev" : "";

function resolveDataDir() {
    // Respect an explicitly configured data directory.
    if (process.env.EQUICORD_USER_DATA_DIR) return process.env.EQUICORD_USER_DATA_DIR;

    const discordUserDataDir = process.env.DISCORD_USER_DATA_DIR ?? app.getPath("userData");
    const dataParent = join(discordUserDataDir, "..");
    const lolcordDataDir = join(dataParent, "Lolcord", suffix);
    const migrationMarker = join(lolcordDataDir, ".lolcord-data-migrated");

    if (!existsSync(migrationMarker)) {
        const legacyDataDirs = process.env.DISCORD_USER_DATA_DIR
            ? [
                join(process.env.DISCORD_USER_DATA_DIR, "..", "EquicordData", suffix),
                join(app.getPath("userData"), "..", "Foldcord", suffix)
            ]
            : [
                join(app.getPath("userData"), "..", "Foldcord", suffix),
                join(app.getPath("userData"), "..", "EquicordData", suffix)
            ];
        const existingLegacyDirs = [...new Set(legacyDataDirs)]
            .filter(dir => dir !== lolcordDataDir && existsSync(dir));
        const fallbackDataDir = existingLegacyDirs.find(dir => existsSync(join(dir, "settings"))) ?? existingLegacyDirs[0]!;

        if (existingLegacyDirs.length) {
            try {
                // Preserve every original folder. Copy in priority order, filling only files
                // that are not already present in Lolcord's new data directory.
                for (const legacyDataDir of existingLegacyDirs) {
                    cpSync(legacyDataDir, lolcordDataDir, {
                        recursive: true,
                        force: false,
                        filter: source => !source.endsWith(".asar") && !source.endsWith(".asar.new")
                    });
                }
                writeFileSync(migrationMarker, existingLegacyDirs.join("\\n"));
            } catch (error) {
                // Keep using the highest-priority old directory if migration cannot complete.
                console.error("[Lolcord] Failed to migrate user data; continuing with the legacy directory.", error);
                return fallbackDataDir;
            }
        }
    }

    return lolcordDataDir;
}

export const DATA_DIR = resolveDataDir();

export const SETTINGS_DIR = join(DATA_DIR, "settings");
export const THEMES_DIR = join(DATA_DIR, "themes");
export const QUICK_CSS_PATH = join(SETTINGS_DIR, "quickCss.css");
export const SETTINGS_FILE = join(SETTINGS_DIR, "settings.json");
export const NATIVE_SETTINGS_FILE = join(SETTINGS_DIR, "native-settings.json");
export const DEV_MIGRATED = join(SETTINGS_DIR, "migration");
export const ALLOWED_PROTOCOLS = [
    "https:",
    "http:",
    "steam:",
    "spotify:",
    "com.epicgames.launcher:",
    "tidal:",
    "itunes:",
    "vrcx:",
    "tg:",
];

export const IS_VANILLA = /* @__PURE__ */ process.argv.includes("--vanilla");

if (IS_DEV) {
    const prodDir = join(DATA_DIR, "..");
    const settings = join(prodDir, "settings", "settings.json");
    const quickCss = join(prodDir, "settings", "quickCss.css");

    let migrated = false;
    if (existsSync(DEV_MIGRATED)) {
        const content = readFileSync(DEV_MIGRATED, "utf-8");
        migrated = content.includes("migrated");
    }

    if (!migrated) {
        setTimeout(() => {
            try {
                if (existsSync(settings)) copyFileSync(settings, SETTINGS_FILE);
                if (existsSync(quickCss)) copyFileSync(quickCss, QUICK_CSS_PATH);
                writeFileSync(DEV_MIGRATED, "migrated");
                app.relaunch();
                app.exit(0);
            } catch (err) {
                console.error("[Foldcord] Failed to copy prod data:", err);
            }
        }, 5000);
    }
}
