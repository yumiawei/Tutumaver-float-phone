// lib/character-import-extras.ts
// Persist Tavern-card side-car data (world book / regex group) extracted by
// character-storage and bind it to the newly imported character.
//
// Binding semantics: resolveBinding() REPLACES the global worldBookIds /
// regexIds with the character defaults when those are non-empty, so the
// character list must be "global ids + imported id" or the global books and
// regex groups would silently stop applying to this character.

import type { CharacterImportExtras } from "./character-storage";
import {
    getCharacterBinding,
    loadBindingConfig,
    loadRegexes,
    loadWorldBooks,
    saveBindingConfig,
    saveRegexes,
    saveWorldBooks,
    setCharacterBinding,
} from "./settings-storage";

export type AppliedCharacterImportExtras = {
    worldBookEntryCount: number;
    regexRuleCount: number;
};

function mergeIds(...lists: Array<string[] | undefined>): string[] {
    return Array.from(new Set(lists.flatMap((list) => list ?? [])));
}

/**
 * Save the imported world book / regex group (if any) and bind them to the
 * character. Returns the applied counts for the import notice. Throws on
 * storage failure so callers can report that extras did not apply while
 * keeping the character itself.
 */
export function applyCharacterImportExtras(
    characterId: string,
    extras: CharacterImportExtras | null | undefined,
): AppliedCharacterImportExtras {
    const applied: AppliedCharacterImportExtras = { worldBookEntryCount: 0, regexRuleCount: 0 };
    if (!extras || (!extras.worldBook && !extras.regex)) return applied;

    if (extras.worldBook) {
        saveWorldBooks([extras.worldBook, ...loadWorldBooks()]);
        if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("settings-worldbooks-updated"));
        }
        applied.worldBookEntryCount = extras.worldBook.entries.length;
    }
    if (extras.regex) {
        saveRegexes([extras.regex, ...loadRegexes()]); // saveRegexes dispatches its own event
        applied.regexRuleCount = extras.regex.rules.length;
    }

    const config = loadBindingConfig();
    const binding = getCharacterBinding(config, characterId);
    const defaults = { ...binding.defaults };
    if (extras.worldBook) {
        defaults.worldBookIds = mergeIds(
            config.globalDefaults.worldBookIds,
            binding.defaults.worldBookIds,
            [extras.worldBook.id],
        );
    }
    if (extras.regex) {
        defaults.regexIds = mergeIds(
            config.globalDefaults.regexIds,
            binding.defaults.regexIds,
            [extras.regex.id],
        );
    }
    saveBindingConfig(setCharacterBinding(config, { ...binding, defaults }));

    return applied;
}

/** "世界书 70 条 · 正则 45 条" suffix for import notices, or "" when empty. */
export function describeCharacterImportExtras(applied: AppliedCharacterImportExtras): string {
    const parts: string[] = [];
    if (applied.worldBookEntryCount > 0) parts.push(`世界书 ${applied.worldBookEntryCount} 条`);
    if (applied.regexRuleCount > 0) parts.push(`正则 ${applied.regexRuleCount} 条`);
    return parts.join(" · ");
}
