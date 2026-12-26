# Salima T | Portfolio

A one-page portfolio with a cartoon of me that reacts to the cursor.

Built with HTML, CSS, Bootstrap 5.3.8 and plain JavaScript.

| File | What it does |
|---|---|
| `index.html` | All the content |
| `css/style.css` | Colours, layout and animation |
| `js/main.js` | Menu, section highlight, scroll effects, copy button, speech bubble and the character's reactions |
| `js/character.js`, `js/character-net.js` | Bends the six pictures into each other with WebGL2, so the movement is smooth |
| `img/salima-*.webp` | The six pictures of the character |
| `vendor/` | Bootstrap (MIT licence) |

## Run it on your computer

The smooth movement needs a local server. If you open `index.html` directly, she changes picture by picture instead.

```
python3 -m http.server 8000
```

Then open http://localhost:8000
