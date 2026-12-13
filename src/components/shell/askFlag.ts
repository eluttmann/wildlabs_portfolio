/**
 * The ask bar is hidden on every page for now (Nov 12, Eric). Set to true to bring it back everywhere at once.
 *
 * It lives outside AskBar.tsx because that file is a client module: a server component importing a value from it gets
 * a client reference (always truthy), not `false`.
 */
export const ASK_ENABLED = false;
