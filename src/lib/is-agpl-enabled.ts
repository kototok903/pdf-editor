export function isAgplCompressionEnabled() {
  return import.meta.env.VITE_ENABLE_AGPL === "true";
}
