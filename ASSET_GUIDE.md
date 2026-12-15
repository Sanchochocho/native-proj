# Asset guide

## Character atlas

В `assets/characters/` лежат 15 отдельных PNG с прозрачностью: 5 участниц × 3 визуальных состояния. Исходный генеративный атлас сохранён отдельно в рабочем скрипте сборки и нарезан на отдельные файлы для удобного использования в React Native.

| ID | Idle | Happy | Practice |
|---|---|---|---|
| yui | yui_idle.png | yui_happy.png | yui_practice.png |
| mio | mio_idle.png | mio_happy.png | mio_practice.png |
| ritsu | ritsu_idle.png | ritsu_happy.png | ritsu_practice.png |
| tsumugi | tsumugi_idle.png | tsumugi_happy.png | tsumugi_practice.png |
| azusa | azusa_idle.png | azusa_happy.png | azusa_practice.png |

## Room

`assets/room/clubroom_bg.png` — оригинальная пиксельная сцена 960×600 px: окно, школьная клубная комната, музыкальное оборудование, чайный столик и ковёр. Поверх сцены React Native размещает купленный декор.

## Item sprites

- `pastel_ribbon.png`
- `star_hairpin.png`
- `music_badge.png`
- `pick_charm.png`
- `tea_set.png`
- `club_poster.png`
- `warm_lamp.png`
- `flower_pot.png`
- `music_stand.png`
- `metronome.png`

Для отсутствующего или неизвестного ресурса предусмотрен `placeholder.png`.

## Wearable overlays

В `assets/items/wearables/` лежат прозрачные спрайты аксессуаров, которые `PixelCharacter` накладывает на причёску и форму участницы:

- `ribbon.png` — пастельная лента;
- `star_hairpin.png` — заколка-звезда;
- `music_badge.png` — значок клуба;
- `pick_charm.png` — подвеска-медиатор.

Те же аксессуары показываются в примерке из инвентаря, карточках участниц и клубной комнате.

## Animation states

`PixelCharacter` переключает картинку по состоянию и применяет Reanimated transforms:
- `idle`: лёгкое вертикальное покачивание;
- `happy`: короткий двойной прыжок и увеличение;
- `practice`: повторяющийся небольшой наклон и движение вверх/вниз.

`RoomAmbientEffects` рисует плавающие ноты и мерцающие символы. При включённом ограничении анимаций все персонажи и эффекты остаются статичными.
