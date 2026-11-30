/**
 * AboutService.ts - reads and writes the About panel contributor list.
 * Defaults come from src/data/about.json; in-app edits are kept in this
 * browser's localStorage until exported and committed back to about.json.
 */
import defaultGroupsJson from '../data/about.json';

export interface Contributor {
  name: string;
  role: string;
  description: string;
  permanent?: boolean;  // true for people who should never be deleted
}

export interface ContributorGroup {
  heading: string;
  people: Contributor[];
}

// Keep this key stable so saved edits survive app updates.
const ABOUT_STORAGE_KEY = 'freezer-about-contributors';

/** Returns a fresh copy of the list shipped in about.json. */
export function getDefaultContributorGroups(): ContributorGroup[] {
  return JSON.parse(JSON.stringify(defaultGroupsJson)) as ContributorGroup[];
}

/** Returns this browser's edited list, or the defaults when there are no edits (or they are corrupt). */
export function getContributorGroups(): ContributorGroup[] {
  const stored = localStorage.getItem(ABOUT_STORAGE_KEY);
  if (!stored) return getDefaultContributorGroups();
  try {
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed as ContributorGroup[] : getDefaultContributorGroups();
  } catch {
    return getDefaultContributorGroups();
  }
}

/** Saves the edited list to localStorage. */
export function saveContributorGroups(groups: ContributorGroup[]): void {
  localStorage.setItem(ABOUT_STORAGE_KEY, JSON.stringify(groups));
}

/** Throws away local edits so the panel shows about.json again. */
export function resetContributorGroups(): void {
  localStorage.removeItem(ABOUT_STORAGE_KEY);
}

/** Returns the list formatted exactly like about.json, ready to commit. */
export function exportContributorGroupsJson(groups: ContributorGroup[]): string {
  return JSON.stringify(groups, null, 2) + '\n';
}
