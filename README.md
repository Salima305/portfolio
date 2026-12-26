# Salima T | Portfolio

A one-page portfolio with an interactive 3D cartoon of me that follows the cursor.

Built with HTML, CSS, Bootstrap 5.3.8, plain JavaScript and Three.js (WebGL).

| File | What it does |
|---|---|
| `index.html` | All the content |
| `css/style.css` | Colours, layout and animation |
| `js/main.js` | Menu, section highlight, scroll effects, copy button |
| `js/character.js` | The 3D cartoon character |
| `vendor/` | Bootstrap and Three.js (both MIT licence) |

## Run it on your computer

The character loads as a JavaScript module, so the page needs a local server. Opening the file directly shows a still picture instead.

```
python3 -m http.server 8000
```

Then open http://localhost:8000
