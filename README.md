# Nizhniy Gorod & SHADOW DUEL

Explore a neon city with friends or challenge one player to a first-person duel. Both games run in the browser and share one Node.js server. No account required.

<table>
<tr>
<th width="50%"><a href="https://nizhniy-gorod-multiplayer.onrender.com/">Play Nizhniy Gorod ↗</a></th>
<th width="50%"><a href="https://nizhniy-gorod-multiplayer.onrender.com/shadow-duel/">Play SHADOW DUEL ↗</a></th>
</tr>
<tr>
<td width="50%" valign="top"><a href="https://nizhniy-gorod-multiplayer.onrender.com/"><img width="520" alt="Rain and neon signs in the city hub" src="https://github.com/user-attachments/assets/f3756a9a-a6d0-4841-b76e-6a9b03df79df"></a><br><strong>Shared city · Russian</strong><br>Dig through mine floors, gather resources and send credits to friends.</td>
<td width="50%" valign="top"><a href="https://nizhniy-gorod-multiplayer.onrender.com/shadow-duel/"><img width="520" alt="SHADOW DUEL menu overlooking the industrial yard at Site 04" src="https://github.com/user-attachments/assets/39c13d92-77cf-43f8-b47d-a61f4e086957"></a><br><strong>1v1 · Ukrainian &amp; English</strong><br>Train solo or invite a friend to Site 04. The first player to win five rounds takes the match.</td>
</tr>
</table>

The hosted demos can take a minute to wake up. [Run locally](#run-locally) · [Инструкция на русском](#по-русски)

[Contributing](CONTRIBUTING.md) · [Roadmap](ROADMAP.md) · [Game checks](https://github.com/styraczka-pixel/nizhniy-gorod-multiplayer/actions/workflows/checks.yml) · [Report a bug or suggest a feature](https://github.com/styraczka-pixel/nizhniy-gorod-multiplayer/issues/new/choose)

## Play with a friend

**Nizhniy Gorod** — Enter different nicknames, select **Играть онлайн** and press **▶ Играть**. Move with **WASD** or the arrow keys. Press **E** or **Space** to interact, hold **E** to mine, and press **M** or **Esc** for the menu. Try mining a block together. Once one player breaks it, both players see the opening.

**SHADOW DUEL** — Use a browser with WebGL 2. Choose **EN** for English. In **0.4 beta**, select **Create Room** and **Copy Invite** on the default host. Send the link privately. Your guest opens it, completes graphics setup if needed, checks the prefilled code and selects **Join Room**. If the clipboard is unavailable or you use a custom server, share the six digits and select **Join by Code** on the same server. Both players mark themselves ready. For a solo session, choose **Training**.

## Run locally

With Git, Node.js 18 or newer and npm installed, run the following commands.

```sh
git clone https://github.com/styraczka-pixel/nizhniy-gorod-multiplayer.git
cd nizhniy-gorod-multiplayer
npm ci --omit=dev
npm start
```

Open [the city](http://localhost:3000/) or [the duel](http://localhost:3000/shadow-duel/). For a quick multiplayer check, open the city in a second browser profile with another nickname. Stop the server with `Ctrl+C`.

## How the games share a server

| Game | Client | WebSocket | State |
| --- | --- | --- | --- |
| Nizhniy Gorod | [index.html](index.html) | `/ws` | [server.js](server.js) tracks players, mined blocks, resource timers and the last ten chat messages. |
| SHADOW DUEL | [Three.js client](shadow-duel/client/) | `/shadow-duel/ws` | The [room server](shadow-duel/server.js) manages duels using the [shared simulation](shadow-duel/shared/sim.js). |

Restarting the server closes active rooms and resets shared world state. City inventories, quests and upgrades stay in each player's browser. In-game transfers work only between connected players.

To deploy your own copy on Render, connect your fork under **New → Blueprint**, review [render.yaml](render.yaml) and the service plan, then deploy. Both games use the same host. The health check is at `/health`.

## По-русски

[Нижний город](https://nizhniy-gorod-multiplayer.onrender.com/) · [SHADOW DUEL](https://nizhniy-gorod-multiplayer.onrender.com/shadow-duel/)

<details>
<summary>Управление, запуск на своём компьютере и синхронизация</summary>

### Как играть

В «Нижнем городе» введите разные ники, нажмите **Играть онлайн**, затем **▶ Играть**. Ходите с помощью **WASD** или стрелок. Для действия нажмите **E** или **пробел**, для добычи руды удерживайте **E**. Меню открывается по **M** или **Esc**.

Для дуэли откройте SHADOW DUEL на двух компьютерах в браузере с WebGL 2. В версии 0.4 на стандартном сервере создайте комнату, нажмите **Копіювати посилання** и отправьте ссылку другу в личном сообщении. После настройки графики код появится в форме входа. Игрок проверяет его и сам подтверждает вход. На другом сервере или без доступа к буферу обмена передайте шесть цифр и подключитесь по коду. Оба подтверждают готовность. Для одиночной игры выберите тренировку.

### Локальный запуск

Установите Node.js 18 или новее и npm. Скачайте проект, откройте терминал в папке с корневым `package.json` и выполните `npm ci --omit=dev`, затем `npm start`. Откройте [город](http://localhost:3000/) или [дуэль](http://localhost:3000/shadow-duel/). Для остановки нажмите `Ctrl+C`. При перезапуске сервера активные комнаты закрываются.

### Что синхронизируется в городе

- Координаты, комнаты, этаж шахты, направление и цвет куртки.
- Список подключённых игроков и отключения.
- Общий чат с ограничением частоты сообщений и окном последних 10 сообщений.
- Уведомления о копке шахты, сборе грибов/лозы, казино и переходах.
- Общие пробитые блоки шахты: этажи генерируются одинаково у всех игроков, а разрушенные блоки синхронизируются и сохраняются на сервере до перезапуска.
- Общий сбор грибов и лозы на ферме и в оранжерее: ресурс исчезает у всех, сервер выдаёт добычу только собравшему игроку, затем показывает ресурс снова после таймера.
- Результаты всех игр казино: над игроком на короткое время загорается «ВЫИГРАЛ!» или «ПРОИГРАЛ», это видно другим игрокам в казино.
- Перевод денег игрокам онлайн: сервер проверяет сумму, наличие получателя и списывает/зачисляет баланс только владельцам этих подключений.

Личные сохранения, инвентарь, задания и улучшения остаются в браузере игрока. Баланс загружается из личного сохранения при входе и синхронизируется с сервером для переводов; сервер не даёт клиенту менять чужой баланс. Идентификатор подключения создаётся заново при каждом входе, поэтому переводы доступны только игрокам, которые сейчас онлайн.

### Публикация для друзей

Для своей копии на Render выберите **New → Blueprint**, подключите свой репозиторий и проверьте настройки [render.yaml](render.yaml) и тариф. После запуска отправьте друзьям HTTPS-ссылку на сервис. Для дуэли добавьте к ней `/shadow-duel/`. Если сервис спит, первая загрузка может занять около минуты.

</details>

## Contribute and test

Run `npm test` for eight automated checks covering room links, lobby screens and match simulation. GitHub Actions also checks JavaScript syntax on Node.js 22 and 24. See [CONTRIBUTING.md](CONTRIBUTING.md) for a two-player test plan and [ROADMAP.md](ROADMAP.md) for proposed improvements.

## Report a bug

[Open an issue](https://github.com/styraczka-pixel/nizhniy-gorod-multiplayer/issues/new/choose) with the game name, browser version, steps to reproduce and what each player saw. For graphics issues, include the graphics profile. Remove private room codes and chat messages from screenshots.

## License

The original game code is available under the [MIT License](LICENSE) © 2026 styraczka-pixel. See [asset credits and redistribution terms](shadow-duel/ASSET_LICENSES.md) for SHADOW DUEL artwork, audio, fonts and third-party libraries.
