export type ThemeChoice = 'system' | 'light' | 'dark';

export const THEME_STORAGE_KEY = 'sampul-theme';

/** Reads the saved choice, falling back to the system preference. */
export function getStoredTheme(): ThemeChoice {
	try {
		const value = localStorage.getItem(THEME_STORAGE_KEY);
		return value === 'light' || value === 'dark' ? value : 'system';
	} catch {
		return 'system';
	}
}

/** Applies a choice to the document; “system” defers to the CSS media query. */
export function applyTheme(choice: ThemeChoice): void {
	const root = document.documentElement;
	if (choice === 'system') {
		root.removeAttribute('data-theme');
	} else {
		root.dataset.theme = choice;
	}
}

export function setTheme(choice: ThemeChoice): void {
	try {
		if (choice === 'system') {
			localStorage.removeItem(THEME_STORAGE_KEY);
		} else {
			localStorage.setItem(THEME_STORAGE_KEY, choice);
		}
	} catch {
		// Storage may be unavailable (private mode); still apply it for this visit.
	}
	applyTheme(choice);
}
