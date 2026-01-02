// Renombramos a .cjs para forzar el modo CommonJS y evitar conflictos con Vite
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
}