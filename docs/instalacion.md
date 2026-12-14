# Instalación

Se puede instalar en **n8n Cloud** o en un **n8n propio con Docker**. En los dos casos se necesita:

- Una planilla de Google Sheets con una pestaña llamada **Pedidos** (versión en español) u **Orders** (versión en inglés), con los encabezados de [`workflows/es/planilla-pedidos.csv`](../workflows/es/planilla-pedidos.csv) o [`workflows/en/orders-sheet.csv`](../workflows/en/orders-sheet.csv) en la fila 1.

Hay dos versiones idénticas del flujo, una en español y otra en inglés (textos, formulario, mails y nombres de nodos). Las dos se generan desde [`scripts/generar-workflows.mjs`](../scripts/generar-workflows.mjs): para cambiar textos o productos, editá ese archivo y corré `node scripts/generar-workflows.mjs`.
- Un bot de Telegram creado con [@BotFather](https://t.me/BotFather) y su token.
- El **chat ID** del dueño. Hay que mandarle un mensaje al bot y abrir `https://api.telegram.org/bot<TOKEN>/getUpdates`: el valor es `"chat":{"id":...}`. Si aparece `"result": []`, el bot todavía no recibió ningún mensaje.

## Opción A: importar en cualquier n8n (Cloud o propio)

1. Crear un workflow vacío → menú **⋯ → Import from File…** → `workflows/es/workflow-alertas-error.json` (o `workflows/en/error-alerts-workflow.json`). Guardar.
2. Repetir con `workflows/es/workflow-pedidos.json` (o `workflows/en/order-workflow.json`).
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
3. Subir los workflows. El script completa el chat ID y la planilla (`GOOGLE_SHEET_ID`), configura el Error workflow y reutiliza las credenciales que ya existan en n8n:
   ```bash
   node scripts/subir.mjs workflows/es/*.json
   ```
   Con `--actualizar` reemplaza un workflow existente y conserva las credenciales y la planilla ya elegidas. Requiere Node.js 20.12 o superior.
4. Seguir desde el paso 4 de la opción A (lo que el script ya haya resuelto, se saltea).

### Pedidos de ejemplo

Para llenar la planilla con pedidos realistas (por ejemplo, antes de una demo):

```bash
node scripts/pedidos-de-ejemplo.mjs es      # 3 pedidos en español
node scripts/pedidos-de-ejemplo.mjs en 4    # 4 pedidos en inglés
```

Activa el workflow si hace falta, manda los pedidos por el formulario y verifica que se hayan procesado. Los mails van a `DEMO_EMAIL` con `+nombre` (ej. `tumail+lucia@gmail.com`), así nunca le llegan a un desconocido.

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
