# 🧁 Pedidos automáticos para pequeños negocios

**Del formulario a la planilla, el mail del cliente y el celular del dueño, sin copiar y pegar nada.**

Automatización hecha con **n8n** para negocios que reciben pedidos (pastelerías, viandas, tiendas, emprendimientos) y hoy los anotan a mano desde WhatsApp o Instagram.

![Demo del flujo](docs/capturas/demo.gif)

▶️ **[Ver el video de 40 segundos](https://youtu.be/dA-HXQZTjgY)** · [English version](https://youtu.be/whqcJF6_IV8)

---

## El problema

- Los pedidos llegan por varios canales y **se pierden** entre mensajes.
- Alguien tiene que **pasarlos a mano** a una planilla, y ahí aparecen los errores.
- El cliente no sabe si su pedido llegó, entonces **pregunta de nuevo**.
- El dueño se entera tarde, o no se entera.

## La solución

| Quién | Qué ve |
|---|---|
| **El cliente** | Un formulario simple. Al enviarlo recibe un **mail de confirmación** con número de pedido y total. |
| **El dueño** | Un **mensaje en Telegram** al instante con todos los datos del pedido. |
| **El negocio** | Todos los pedidos ordenados en **Google Sheets**, con fecha, total y estado. Listos para filtrar o sumar. |

Todo pasa en segundos, sin que nadie toque nada.

## Cómo funciona

```mermaid
flowchart LR
  A["📝 Cliente completa<br/>el formulario"] --> B["✅ Validar datos<br/>y calcular total"]
  B --> C[("📊 Guardar en<br/>Google Sheets")]
  C --> D{"✉️ Mail de<br/>confirmación"}
  D -- enviado --> E["📱 Aviso al dueño<br/>por Telegram"]
  D -- falló --> F["⚠️ Aviso: contactar<br/>al cliente a mano"]
```

Un segundo workflow vigila al primero: **si cualquier paso falla, avisa por Telegram** con el detalle del error y un link para revisarlo.

## Lo que lo hace confiable

Una automatización que funciona en la demo no alcanza: tiene que seguir funcionando cuando algo falla.

- **El pedido nunca se pierde.** Se guarda en la planilla *antes* de cualquier otra cosa. Si después falla el mail, el pedido ya está registrado.
- **Falla de forma controlada.** Si el mail no se puede enviar, el flujo no se corta: le avisa al dueño para que contacte al cliente.
- **Reintentos automáticos.** Si Google o Telegram tienen un problema momentáneo, el paso se reintenta solo antes de dar error.
- **Alertas de errores.** Cualquier falla inesperada llega por Telegram con el paso que falló y un link a la ejecución.
- **Validación de datos.** Se rechazan productos inexistentes y cantidades inválidas, aunque alguien intente saltearse el formulario.
- **Seguridad.** Lo que escribe el cliente se escapa antes de ir al mail (nadie puede meter links o HTML en un mail "oficial" del negocio) y se guarda como texto literal en la planilla, lo que evita la *inyección de fórmulas*.

## Se adapta a otros negocios

La misma base sirve para:

- **Turnos y reservas** (peluquerías, consultorios, canchas)
- **Pedidos de presupuesto** (servicios, construcción, eventos)
- **Inscripciones** (cursos, talleres, eventos)
- **Reclamos y soporte** (con aviso al responsable y seguimiento por estado)

Y se puede conectar con WhatsApp, Mercado Pago, Google Calendar, el CRM del negocio, etc.

## Tecnologías

**n8n** · Google Sheets API · Gmail API · Telegram Bot API · JavaScript · Docker

## Probarlo o instalarlo

Los workflows están en [`workflows/es/`](workflows/es/) (español) y [`workflows/en/`](workflows/en/) (inglés). Se pueden importar en cualquier n8n, en la nube o instalado en un servidor propio.
Paso a paso: **[docs/instalacion.md](docs/instalacion.md)**.

---

## ¿Querés algo así para tu negocio?

Armo automatizaciones a medida: conecto las herramientas que ya usás para que las tareas repetitivas se hagan solas.

- 💼 **Workana:** [workana.com/freelancer/martin-esperon](https://www.workana.com/freelancer/009aa7d8aa1149875d57fd5fcace7550)
- 🟢 **Fiverr:** [fiverr.com/martinesperon](https://www.fiverr.com/martinesperon)
- ✨ **Contra:** [contra.com/martin_esperon](https://contra.com/martin_esperon_9c2u0b93)
- 🇪🇸 **Malt:** [malt.com/profile/martinesperon](https://www.malt.com/profile/martinesperon)
- 🔗 **LinkedIn:** [linkedin.com/in/martín-esperon](https://www.linkedin.com/in/mart%C3%ADn-esperon-302377259/)
- ✉️ **Mail:** [martin.esperon133@gmail.com](mailto:martin.esperon133@gmail.com)
