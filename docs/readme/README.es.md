<p align="center"><a href="../../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <b>Español</b></p>

<p align="center"><img src="../../web/public/icons/192.png" width="88" alt="Parachute"></p>
<h1 align="center">Parachute</h1>
<p align="center"><b>Oculta tus datos privados antes de que la IA los vea.</b><br>Pega un chat o suelta una captura. Teléfonos, números de identidad, tarjetas, claves y contraseñas se tapan en tu dispositivo antes de enviar nada a ChatGPT, Claude o quien sea. Luego restauras la respuesta.</p>

<p align="center"><b>Pruébalo ya, sin instalar:</b> <a href="https://wunianze666-netizen.github.io/parachute/#/redact/example">wunianze666-netizen.github.io/parachute</a> · funciona en el móvil y sin conexión</p>

<p align="center"><code>npx github:wunianze666-netizen/parachute setup</code> · añade el servidor MCP a Claude Code, Cursor, Codex y más · Node.js 18+</p>

<p align="center">
  <a href="https://github.com/wunianze666-netizen/parachute/actions/workflows/ci.yml"><img src="https://github.com/wunianze666-netizen/parachute/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/releases"><img src="https://img.shields.io/github/v/release/wunianze666-netizen/parachute?include_prereleases&label=release" alt="Release"></a>
  <a href="../../LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a>
  <a href="https://github.com/wunianze666-netizen/parachute/stargazers"><img src="https://img.shields.io/github/stars/wunianze666-netizen/parachute?style=flat" alt="Stars"></a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="run-dark.gif">
    <img src="run-light.gif" width="860" alt="Uso real en la web de Parachute: se pega un mensaje con un teléfono, un correo, una tarjeta y una clave falsos; cada uno pasa a ser [PHONE_1] o similar; se pega la respuesta de la IA con los marcadores y Restaurar pone los valores reales.">
  </picture>
</p>

<p align="center"><a href="https://wunianze666-netizen.github.io/parachute/">Web</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/redact/example">Pruébalo</a> · <a href="#instalar">Instalar</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/bench">Resultados</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/arena">Arena</a> · <a href="https://wunianze666-netizen.github.io/parachute/#/faq">Preguntas</a> · <a href="../../PRIVACY.md">Privacidad</a> · <a href="../../DISCLAIMER.md">Aviso legal</a></p>

Medido con 486 muestras sintéticas en chino e inglés: **100%** de los datos privados detectados en chats, correos y formularios de plantilla (intervalo 95% 98.8–100%), **93.7%** en 64 mensajes escritos como reales, precisión **100%** y 0 falsas alarmas en 128 textos parecidos pero inofensivos. Capturas: **79.1%** de los valores tapados en 48 capturas de chat. No detecta nombres sueltos, letra manuscrita ni direcciones sin número.

La comparación con Presidio y los resultados del conjunto de reserva se actualizarán aquí. Consulta la [versión en inglés](../../README.md#measured).

También en la otra dirección: el **Escáner** encuentra instrucciones ocultas para agentes de IA en páginas, correos o capturas antes de que tu agente las lea.

## Cómo funciona

1. **Ocultar**: pega texto o una captura; los datos privados pasan a `[PHONE_1]` o a una barra negra.
2. **Preguntar a la IA**: envía la copia segura. La IA entiende la pregunta, pero no ve tus datos reales.
3. **Restaurar**: pega la respuesta; los marcadores vuelven a tus valores reales, en tu dispositivo.

## Instalar

| Quieres | Haz esto |
|---|---|
| Usarlo ya, en cualquier dispositivo | Abre [la web](https://wunianze666-netizen.github.io/parachute/). Nada que instalar. |
| Una app en el móvil o el ordenador | En la web: **Instalar** (Chrome, Edge), **Compartir → Añadir a pantalla de inicio** (iPhone, iPad), **Archivo → Añadir al Dock** (Safari en Mac). Funciona sin conexión. |
| La extensión del navegador | Descarga el zip para [Chrome](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-chrome.zip), [Edge](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-edge.zip) o [Firefox](https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute-extension-firefox.zip) y sigue los 3 pasos de la [página de instalación](https://wunianze666-netizen.github.io/parachute/#/install). En las tiendas: pronto. |
| Tu agente de código (MCP) | `npx github:wunianze666-netizen/parachute setup`, y `… doctor` para comprobar |
| Línea de comandos | `npm i -g https://github.com/wunianze666-netizen/parachute/releases/latest/download/parachute.tgz` y luego `parachute redact chat.txt` |
| npm | `npx parachute-scan` (pronto) |

`parachute setup` busca Claude Code, Claude Desktop, Cursor, Codex, Windsurf, Gemini CLI y VS Code y añade el servidor MCP a cada uno. Hace copia de cada archivo de configuración antes de cambiarlo y nunca sobrescribe uno que no pueda leer. `parachute doctor` dice claramente qué falta.

## Límites

- No detecta nombres sueltos (es una decisión: parecen palabras normales).
- Se le escapan las direcciones sin número.
- Puede pasar por alto algunos teléfonos fijos o confundir un número de seguimiento con un teléfono.
- Puede omitir o tapar solo en parte las contraseñas cortas, sin etiqueta o con espacios.
- Letra manuscrita, fotos de papel y texto pequeño o borroso en capturas a menudo no se leen. Las capturas de móvil van peor que las de ordenador.
- El conjunto de prueba es sintético y lo escribió este proyecto. Toma los números como un máximo y revisa antes de enviar.

Privacidad: lo que pegas o sueltas no sale de tu dispositivo. [PRIVACY.md](../../PRIVACY.md)

Documentación completa en el [README en inglés](../../README.md).
