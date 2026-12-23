# Cómo recuperar la tienda desde un respaldo

Esta guía es para cuando se pierden datos o fotos. Está pensada para seguirse paso a paso.

## Qué se guarda

Cada domingo, entre las 4:00 y las 5:00 de la mañana (hora de Lima), la web copia sola:

- **Los datos:** productos, categorías, portada, ajustes, reclamos y cuentas del panel.
- **Las fotos**, en todos sus tamaños.

La copia queda cifrada en un almacén privado de Cloudflare, `kataleya-backups`. Se conservan al menos las últimas 8. Nadie puede borrar una copia recién hecha durante 49 días.

No se guardan las sesiones abiertas, los enlaces para crear contraseñas ni los contadores de intentos: son temporales.

Después de cada copia llega un correo: "Respaldo semanal listo" o "El respaldo semanal falló". **Si un domingo no llega ninguno, revísalo.**

## La clave de recuperación

Las copias solo se abren con un archivo que empieza así: `# Clave de recuperación de los respaldos de Kataleya Flowers`.

- Guárdalo en dos lugares seguros, por ejemplo un gestor de contraseñas y un USB.
- No lo subas a GitHub, Vercel ni Cloudflare, y no lo envíes por chat.
- **Sin ese archivo, nadie puede abrir las copias.**

Si lo pierdes, crea una clave nueva con `node scripts/backup-keygen.mjs <archivo-nuevo>`, cambia `BACKUP_AGE_RECIPIENT` en Vercel y vuelve a publicar. La siguiente copia guarda todo otra vez con la clave nueva. Las copias anteriores ya no se podrán abrir.

## Bajar una copia a tu computadora

Hazlo una vez al mes y guárdala en un USB. Así tendrás una copia aunque pierdas la cuenta de Cloudflare.

```bash
node --env-file=.env scripts/backup-download.mjs C:/Users/tu-usuario/kataleya-respaldos
```

Con `--list` ves las copias que hay y con `--id=<id>` eliges una. Los archivos siguen cifrados.

## Restaurar

La restauración nunca reemplaza datos: solo escribe en una base vacía. La web actual sigue intacta hasta el último paso.

1. **Baja la copia** con el comando de arriba y anota la carpeta que muestra.
2. **Crea un proyecto o una rama vacía en Neon.** Copia su conexión directa (sin `-pooler`) en un archivo aparte, por ejemplo `.env.restore`:

   ```
   DATABASE_URL_UNPOOLED=
   ```

3. **Crea las tablas:**

   ```bash
   node --env-file=.env.restore scripts/migrate-neon.mjs --apply
   ```

   Si el proyecto tiene migraciones más nuevas que la copia, usa la versión del código de la fecha del respaldo y aplica las nuevas después de restaurar.
4. **Haz la prueba.** Abre y revisa todo, sin guardar nada:

   ```bash
   node --env-file=.env --env-file=.env.restore scripts/backup-restore.mjs <carpeta-de-la-copia> --identity=<archivo-de-la-clave>
   ```

5. **Restaura:** el mismo comando con `--apply`. Al final compara fila por fila y dice "Restaurado y comparado".
6. **Si también se perdieron fotos**, agrega `--photos-bucket=kataleya-images`. Solo sube las que faltan. Si encuentra una foto distinta con el mismo nombre, se detiene sin subir ninguna.
7. **Conecta la web:** pon en Vercel la nueva `DATABASE_URL` (la conexión con `-pooler`) y vuelve a publicar.

Si las fotos pasan a otro dominio, también hay que cambiar sus direcciones en los datos.

## Abrir una copia sin este proyecto

Los archivos `.age` usan un formato abierto. Con el programa gratuito [age](https://github.com/FiloSottile/age):

```bash
age -d -i clave.txt -o datos.json.gz <id>.json.gz.age
```

`manifest.json` indica qué archivo cifrado corresponde a cada foto.
