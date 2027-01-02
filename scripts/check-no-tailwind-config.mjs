const FORBIDDEN = [
  'tailwind.config.js',
  'tailwind.config.ts',
  'tailwind.config.mjs',
  'tailwind.config.cjs',
];

const exists = await Promise.all(FORBIDDEN.map((name) => Bun.file(name).exists()));
const found = FORBIDDEN.filter((_, index) => exists[index]);

if (found.length > 0) {
  console.error(
    `✖ Tailwind v4 es CSS-puro. Remové ${found.join(', ')} y mové la config a globals.css como CSS custom properties.`,
  );
  process.exit(1);
}
