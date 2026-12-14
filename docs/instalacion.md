# Instalación

Se puede instalar en **n8n Cloud** o en un **n8n propio con Docker**. En los dos casos se necesita:

- Una planilla de Google Sheets con los encabezados de [`workflows/planilla-pedidos.csv`](../workflows/planilla-pedidos.csv). Se carga con *Archivo → Importar → Subir → Reemplazar hoja actual*.
- Un bot de Telegram creado con [@BotFather](https://t.me/BotFather) y su token.
- El **chat ID** del dueño. Hay que mandarle un mensaje al bot y abrir `https://api.telegram.org/bot<TOKEN>/getUpdates`: el valor es `"chat":{"id":...}`. Si aparece `"result": []`, el bot todavía no recibió ningún mensaje.

## Opción A: importar en cualquier n8n (Cloud o propio)

1. Crear un workflow vacío → menú **⋯ → Import from File…** → `workflows/workflow-alertas-error.json`. Guardar.
2. Repetir con `workflows/workflow-pedidos.json`.
3. En los nodos de Telegram, reemplazar `PEGÁ_ACÁ_TU_CHAT_ID` por el chat ID.
4. Asignar credenciales: **Google Sheets OAuth2**, **Gmail OAuth2** y **Telegram API**.
5. En **Guardar en planilla**, elegir la planilla y la hoja.
   > n8n puede vaciar el mapeo de columnas al cambiar la planilla o la credencial. Si pasa, cada columna se mapea con `{{ $json.<campo> }}`: `ID → id`, `Fecha → fecha`, `Nombre → nombre`, `Email → email`, `Teléfono → telefono`, `Producto → producto`, `Cantidad → cantidad`, `Precio unitario → precioUnitario`, `Total → total`, `Notas → notas`, `Estado → estado`. En *Options*, *Cell Format* tiene que quedar en **RAW**.
6. En el workflow de pedidos: **⋯ → Settings → Error workflow** → *Alertas de error (Telegram)*.
7. Probar con **Execute workflow** y después activarlo.

## Opción B: n8n propio con Docker

```bash
cp .env.example .env
docker compose up -d
```

1. Abrir `http://localhost:5678` y crear el usuario administrador.
2. **Settings → n8n API → Create an API key**, y pegarla en `.env` junto con `TELEGRAM_CHAT_ID`.
3. Subir los workflows. El script completa el chat ID y configura el Error workflow solo:
   ```bash
   node scripts/subir.mjs workflows/workflow-alertas-error.json workflows/workflow-pedidos.json
   ```
   Con `--actualizar` reemplaza un workflow existente y conserva las credenciales ya asignadas. Requiere Node.js 20.12 o superior.
4. Seguir desde el paso 4 de la opción A.

### Credenciales de Google en un n8n propio

En n8n Cloud, Google se conecta con un clic. En un n8n propio hay que registrar una app OAuth:

1. En [Google Cloud Console](https://console.cloud.google.com/), crear un proyecto y habilitar **Google Sheets API**, **Google Drive API** y **Gmail API**.
2. En **Google Auth Platform**, configurar la app como **External** y agregar la cuenta a usar en **Test users**.
3. Crear un cliente OAuth de tipo **Web application**, con este redirect URI: `http://localhost:5678/rest/oauth2-credential/callback` (o el dominio del servidor).
4. Cargar el Client ID y el Client secret en las credenciales de n8n y tocar **Sign in with Google**.

> Mientras la app esté en modo *Testing*, Google vence el permiso a los 7 días y hay que volver a conectarlo. Para uso continuo, publicar la app.

## Personalizar

- **Productos y precios:** se cambian en dos lugares, el desplegable del nodo *Formulario de pedido* y la lista `PRECIOS` del nodo *Preparar pedido*. Los nombres tienen que coincidir exactamente.
- **Textos del mail:** en el nodo *Mail de confirmación* (HTML).
- **Nombre del remitente:** en *Mail de confirmación → Options → Sender Name*.
