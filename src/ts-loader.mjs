// Custom loader that rewrites .js imports to .ts for testing
export async function resolve(specifier, context, nextResolve) {
  if (specifier.endsWith('.js') && !specifier.startsWith('node:') && (specifier.startsWith('.') || specifier.startsWith('/'))) {
    const tsSpecifier = specifier.replace(/\.js$/, '.ts');
    return nextResolve(tsSpecifier, context);
  }
  return nextResolve(specifier, context);
}
