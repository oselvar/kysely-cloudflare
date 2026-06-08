// Minimal Node.js process type for scripts run with tsx
declare const process: {
	env: Record<string, string | undefined>
}
