# Suranyshki Cinema (v3)

Сайт бронирования билетов в кинотеатр. Работает без сервера и базы данных.

## Как запустить
Откройте файл `index.html` двойным кликом (лучше в Chrome или Edge). Интернет не нужен.

## Как выложить бесплатно на GitHub
1. Создайте репозиторий и загрузите в него все файлы из этой папки.
2. Settings → Pages → Branch: main, папка / (root) → Save.
3. Через минуту сайт откроется по адресу https://ИМЯ.github.io/РЕПОЗИТОРИЙ/

## Где хранятся данные
Пользователи и билеты лежат в localStorage браузера, поэтому на каждом устройстве данные свои.

## Структура
- index.html: каркас страницы
- css/style.css: тёмное оформление
- js/data.js: фильмы и залы
- js/app.js: страницы, вход, регистрация, покупка билетов
- js/hall3d.js: 3D-зал (Three.js)
- lib/: Three.js, OrbitControls, BufferGeometryUtils и генератор QR-кодов

- posters/: сюда кладите постеры (названия файлов в posters/README.txt)
- halls/: сюда кладите фото залов (названия в halls/README.txt)
- fonts/: шрифты Playfair Display и Inter
