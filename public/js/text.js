import { plural, translator } from './i18n.js';

const daysUa = n => `${n} ${plural(n, 'день', 'дні', 'днів')}`;
const daysEn = n => `${n} day${n === 1 ? '' : 's'}`;

export const t = translator({
  ua: {
    tagline: 'Спокійні справи для рук, коли хочеться перепочити.',
    guest: 'Грати як гість', join: 'Створити акаунт', login: 'Увійти', menu: 'Меню', settings: 'Налаштування', friends: 'Друзі', back: 'Назад',
    play: 'Грати', resume: 'Грати далі',
    at: (level, score) => `Рівень ${level}, ${score} ${plural(score, 'очко', 'очки', 'очок')}`,
    best: n => `Найкращий результат: ${n}`,
    week: 'Цей тиждень', weekdays: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'], played: 'була гра',
    row: n => `${daysUa(n)} поспіль`, all: n => `Усього ${daysUa(n)}`,
    language: 'Мова', sound: 'Звук', timer: 'Таймер у грі', days: 'Дні',
    on: 'Увімкнено', off: 'Вимкнено', daysRow: 'Поспіль', daysAll: 'Усі разом', daysOff: 'Не показувати',
    daysHelp: 'День рахується, коли пройдено хоча б один рівень.',
    offlineReady: 'Тепер можна грати й без інтернету', offline: 'Немає зв’язку', noServer: 'Сервер зараз не відповідає',
    unsent: 'Новий прогрес поки тільки в цьому браузері. Він надішлеться, коли з’явиться зв’язок.',
    failed: 'Гра не відкрилась. Перевір інтернет і спробуй ще раз.', retry: 'Спробувати ще раз',
    local: 'Ти граєш як гість: прогрес є тільки в цьому браузері. З акаунтом він буде й на інших пристроях.',

    account: 'Акаунт', picture: 'Картинка', picturePic: 'Малюнок', pictureLetter: 'Літера', pictureColor: 'Лише колір', letter: 'Літера', color: n => `Колір ${n}`,
    privacy: 'Ми не зберігаємо твою пошту й пароль. Адреса потрібна один раз, щоб надіслати код, і в нас не залишається.',
    offlineSettings: 'Без зв’язку не можна увійти, вийти, створити акаунт, змінити пароль чи друзів. Грати й міняти решту налаштувань можна.',
    logout: 'Вийти', expired: 'Треба увійти ще раз. Прогрес у цьому браузері на місці.', asGuest: 'Грати як гість',
    newCode: 'Новий код відновлення', changePassword: 'Змінити пароль',
    show: 'Що бачать друзі', shows: { week: 'Рівні за тиждень', level: 'Найвищий рівень', score: 'Найкращий результат', row: 'Найбільше правильних поспіль', days: 'Кількість днів', pair: 'Пара' },
    showHelp: 'Нік і картинку друзі бачать завжди. У які саме дні ти граєш, не бачить ніхто.',

    nickname: 'Нік', anotherNick: 'Інший нік', joinHelp: 'Пошта не потрібна. Запам’ятай нік і придумай пароль.',
    password: 'Пароль', newPassword: 'Новий пароль', oldPassword: 'Теперішній пароль', passwordHelp: 'Щонайменше 9 символів', showPassword: 'Показати пароль',
    haveAccount: 'У мене вже є акаунт', forgotNick: 'Не пам’ятаю нік', forgotPassword: 'Не пам’ятаю пароль',
    didYouMean: 'Можливо, це', yes: 'Так', no: 'Ні',
    recoverTitle: 'Повернути акаунт', recoverHelp: 'Введи нік, код відновлення і новий пароль. Якщо немає ні пароля, ні коду, акаунт повернути не вийде.', code: 'Код відновлення', recover: 'Зберегти пароль і увійти',
    bringTitle: 'У цьому браузері вже є прогрес гостя', bringBody: 'Додати його до акаунта?', bring: 'Додати', leaveIt: 'Не додавати', leaveHelp: 'Якщо не додавати, він лишиться тут для гостя.',

    codeAsk: 'Створити код відновлення?', codeWhy: 'Він поверне акаунт, якщо ти забудеш пароль.', codeReplaces: 'Попередній код одразу перестане працювати.',
    codeYes: 'Так, створити', codeNo: 'Ні', codeLater: 'Нічого страшного, це завжди можна зробити пізніше в налаштуваннях.',
    codeTitle: 'Твій код відновлення', codeHelp: 'Код діє, доки ти не створиш новий. Збережи його разом із ніком.', copy: 'Скопіювати', copied: 'Скопійовано', saveFile: 'Зберегти у файл',
    mailTitle: 'Надішли код собі на пошту, щоб не загубити', mailTag: 'радимо', email: 'Пошта', send: 'Надіслати', sent: to => `Надіслано на ${to}. Лист приходить за хвилину або дві. Якщо його немає, глянь у спам.`, mailLocal: 'Це версія на твоєму комп’ютері. Листи звідси не надсилаються, бо пошта ще не підключена.', done: 'Готово',

    recallTitle: 'Пригадай нік', recallHelp: 'Нік складається з трьох англійських слів. Гра не знає, які з них твої, тому просто вибирай те, що здається знайомим.',
    recall: ['Який вигляд?', 'Який настрій?', 'Хто або що?'],
    recallHints: ['Перше слово про вигляд: колір, форма, з чого зроблено.', 'Друге слово про почуття або характер.', 'Третє слово про природу або річ: тварина, рослина, їжа, погода, щось із дому.'],
    firstLetter: 'На яку літеру починалося?', skip: 'Не пам’ятаю', allLetters: 'Усі', recallDone: 'Може, це воно?', recallPart: 'Не все пригадалося. Друзі бачать твій нік у своєму списку, можна спитати в них. Ще він може бути серед збережених паролів у браузері.', tryLogin: 'Спробувати увійти', startAgain: 'Спочатку',

    addFriend: 'Додати друга', ask: 'Запитати', asked: 'Запит надіслано', inviteNew: 'Створити посилання-запрошення', inviteHelp: 'Діє 7 днів, можна дати кільком людям.', inviteCopied: 'Посилання скопійовано',
    inviteTitle: n => `${n} запрошує тебе в друзі`, inviteGuest: 'Тебе запрошують у друзі', inviteGuestHelp: 'Щоб прийняти запрошення, створи акаунт або увійди.', accept: 'Прийняти', notNow: 'Не зараз', inviteAlready: 'Ви вже друзі.',
    noFriends: 'Тут поки нікого. Додай когось за ніком або надішли посилання.', needAccount: 'Щоб додавати друзів, потрібен акаунт.',
    wantsFriend: 'хоче дружити', waiting: 'ще не відповідає', saidLater: 'Не зараз. Це точно хтось, кого ти знаєш?', cancel: 'Скасувати', laterList: 'Відкладені запити',
    resting: 'відпочиває', weekN: n => `${n} ${plural(n, 'рівень', 'рівні', 'рівнів')} за тиждень`, levelN: n => `найвищий рівень ${n}`, scoreN: n => `найкращий результат ${n}`, rowN: n => `${n} правильних поспіль`, me: 'Ти',
    more: 'Більше', removeFriend: 'Видалити з друзів', sureRemove: 'Точно видалити?', pair: 'Пара', pairWith: n => `Пара з ${n}`, pairAsk: 'Стати парою', pairChange: 'Змінити колір або знак', pairEnd: 'Більше не пара', sureEnd: 'Точно?',
    wantsPair: 'хоче бути парою', wantsChange: 'пропонує новий вигляд пари', pairPick: 'Виберіть разом колір і знак', pairOther: 'Інший колір або знак', suggest: 'Запропонувати',
    signs: ['сонце', 'місяць', 'зірка', 'серце', 'крапля', 'зернятко', 'хвиля', 'чашка', 'ключ', 'гора'],
    pictures: { seed: 'зернятко', hen: 'курка', ladybug: 'сонечко', bowl: 'миска', flower: 'квітка', cup: 'чашка', moon: 'місяць', sun: 'сонце', mountain: 'гора', drop: 'крапля' },

    passwordChanged: 'Пароль змінено. На інших пристроях треба буде увійти ще раз.',
    errors: {
      offline: 'Немає зв’язку. Спробуй трохи пізніше.', wrong_login: 'Нік або пароль не підходить.', wrong_code: 'Нік або код не підходить.', wrong_password: 'Теперішній пароль не підходить.',
      short_password: 'Потрібно щонайменше 9 символів.', long_password: 'Пароль задовгий.', too_many: 'Забагато спроб. Зроби перерву й спробуй пізніше.', old_nickname: 'Цей нік уже не вільний. Ось інший.',
      bad_nick: 'Не схоже на нік. Це три англійські слова, наприклад Fluffy Cheerful Cucumber.', bad_email: 'Перевір адресу пошти.', mail_failed: 'Лист не надіслався. Код лишається тут, скопіюй його або спробуй ще раз.', old_code: 'Цей код уже не можна надіслати. Створи новий.',
      no_person: 'Людини з таким ніком немає.', yourself: 'Це твій нік.', own_invite: 'Це твоє власне запрошення. Надішли його другові.', already_friends: 'Ви вже друзі.', many_friends: 'Список друзів повний.', old_invite: 'Це запрошення вже не діє.', old_ask: 'Цей запит уже змінився.',
      have_pair: 'У тебе вже є пара.', they_have_pair: 'Ця людина вже має пару.', not_friends: 'Спершу треба бути друзями.', login: 'Треба увійти ще раз.', other_account: 'Тут уже інший акаунт. Увійди ще раз.', other: 'Щось не вийшло. Спробуй ще раз.',
    },
  },
  en: {
    tagline: 'Calm things to do with your hands when you need a rest.',
    guest: 'Play as a guest', join: 'Create an account', login: 'Log in', menu: 'Menu', settings: 'Settings', friends: 'Friends', back: 'Back',
    play: 'Play', resume: 'Keep playing',
    at: (level, score) => `Level ${level}, ${score} points`,
    best: n => `Best score: ${n}`,
    week: 'This week', weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], played: 'played',
    row: n => `${daysEn(n)} in a row`, all: n => `${daysEn(n)} altogether`,
    language: 'Language', sound: 'Sound', timer: 'Timer in the game', days: 'Days',
    on: 'On', off: 'Off', daysRow: 'In a row', daysAll: 'All together', daysOff: "Don't show",
    daysHelp: 'A day counts when you finish at least one level.',
    offlineReady: 'Ready to play offline', offline: "You're offline", noServer: 'The server is not answering',
    unsent: 'New progress is only in this browser for now. It will be sent when the connection is back.',
    failed: 'The game did not open. Check the internet and try again.', retry: 'Try again',
    local: 'You are playing as a guest: progress is only in this browser. With an account it is on your other devices too.',

    account: 'Account', picture: 'Picture', picturePic: 'Drawing', pictureLetter: 'Letter', pictureColor: 'Only a color', letter: 'Letter', color: n => `Color ${n}`,
    privacy: "We don't store your email or your password. The address is used once to send the code and is not kept by us.",
    offlineSettings: 'Without a connection you cannot log in or out, create an account, change the password or change friends. You can play and change the other settings.',
    logout: 'Log out', expired: 'Please log in again. The progress in this browser is safe.', asGuest: 'Play as a guest',
    newCode: 'New recovery code', changePassword: 'Change password',
    show: 'What friends see', shows: { week: 'Levels this week', level: 'Highest level', score: 'Best score', row: 'Most right grains in a row', days: 'Number of days', pair: 'Pair' },
    showHelp: 'Friends always see your nickname and picture. Nobody sees on which days you play.',

    nickname: 'Nickname', anotherNick: 'Another one', joinHelp: 'No email needed. Remember the nickname and choose a password.',
    password: 'Password', newPassword: 'New password', oldPassword: 'Current password', passwordHelp: 'At least 9 characters', showPassword: 'Show password',
    haveAccount: 'I already have an account', forgotNick: 'I forgot my nickname', forgotPassword: 'I forgot my password',
    didYouMean: 'Did you mean', yes: 'Yes', no: 'No',
    recoverTitle: 'Get your account back', recoverHelp: 'Enter your nickname, recovery code and a new password. If both the password and the code are lost, the account cannot be returned.', code: 'Recovery code', recover: 'Save password and log in',
    bringTitle: 'This browser already has guest progress', bringBody: 'Add it to your account?', bring: 'Add it', leaveIt: "Don't add", leaveHelp: "If you don't, it stays here for the guest.",

    codeAsk: 'Create a recovery code?', codeWhy: 'It brings your account back if you forget the password.', codeReplaces: 'The previous code stops working immediately.',
    codeYes: 'Yes, create it', codeNo: 'No', codeLater: 'No problem, you can always do this later in Settings.',
    codeTitle: 'Your recovery code', codeHelp: 'It works until you create a new one. Keep it together with your nickname.', copy: 'Copy', copied: 'Copied', saveFile: 'Save to a file',
    mailTitle: "Send the code to your email so you don't lose it", mailTag: 'recommended', email: 'Email', send: 'Send', sent: to => `Sent to ${to}. It arrives in a minute or two. If it does not, check the spam folder.`, mailLocal: 'This is the version on your computer. It sends no emails, because email is not connected yet.', done: 'Done',

    recallTitle: 'Remember your nickname', recallHelp: 'A nickname is three words. This game does not know which ones are yours, so just pick what feels familiar.',
    recall: ['What look?', 'What feeling?', 'Who or what?'],
    recallHints: ['The first word is about looks: a color, a shape, a material.', 'The second word is a feeling or a character.', 'The third word is from nature or a thing: an animal, a plant, food, weather, something from home.'],
    firstLetter: 'Which letter did it start with?', skip: "I don't remember", allLetters: 'All', recallDone: 'Could this be it?', recallPart: 'Not everything came back. Friends see your nickname in their list, so you can ask them. It may also be among the passwords saved in your browser.', tryLogin: 'Try to log in', startAgain: 'Start again',

    addFriend: 'Add a friend', ask: 'Ask', asked: 'Question sent', inviteNew: 'Create an invite link', inviteHelp: 'Works for 7 days and for several people.', inviteCopied: 'Link copied',
    inviteTitle: n => `${n} invites you to be friends`, inviteGuest: 'You are invited to be friends', inviteGuestHelp: 'To accept, create an account or log in.', accept: 'Accept', notNow: 'Not now', inviteAlready: 'You are already friends.',
    noFriends: 'Nobody here yet. Add somebody by nickname or send a link.', needAccount: 'You need an account to add friends.',
    wantsFriend: 'wants to be friends', waiting: 'no answer yet', saidLater: 'Not now. Is it really someone you know?', cancel: 'Cancel', laterList: 'Put off for later',
    resting: 'resting', weekN: n => `${n} level${n === 1 ? '' : 's'} this week`, levelN: n => `highest level ${n}`, scoreN: n => `best score ${n}`, rowN: n => `${n} right in a row`, me: 'You',
    more: 'More', removeFriend: 'Remove friend', sureRemove: 'Really remove?', pair: 'Pair', pairWith: n => `Pair with ${n}`, pairAsk: 'Become a pair', pairChange: 'Change color or sign', pairEnd: 'Stop being a pair', sureEnd: 'Really?',
    wantsPair: 'wants to be a pair', wantsChange: 'suggests a new look for your pair', pairPick: 'Choose a color and a sign together', pairOther: 'Another color or sign', suggest: 'Suggest',
    signs: ['sun', 'moon', 'star', 'heart', 'drop', 'seed', 'wave', 'cup', 'key', 'mountain'],
    pictures: { seed: 'seed', hen: 'hen', ladybug: 'ladybug', bowl: 'bowl', flower: 'flower', cup: 'cup', moon: 'moon', sun: 'sun', mountain: 'mountain', drop: 'drop' },

    passwordChanged: 'Password changed. Other devices will need to log in again.',
    errors: {
      offline: 'No connection. Try a little later.', wrong_login: 'The nickname or password does not match.', wrong_code: 'The nickname or code does not match.', wrong_password: 'The current password does not match.',
      short_password: 'At least 9 characters, please.', long_password: 'The password is too long.', too_many: 'Too many tries. Take a break and try later.', old_nickname: 'This nickname is no longer free. Here is another one.',
      bad_nick: 'This does not look like a nickname. It is three words, like Fluffy Cheerful Cucumber.', bad_email: 'Check the email address.', mail_failed: 'The email was not sent. The code stays here: copy it or try again.', old_code: 'This code can no longer be sent. Create a new one.',
      no_person: 'Nobody has this nickname.', yourself: 'This is your own nickname.', own_invite: 'This is your own invite. Send it to a friend.', already_friends: 'You are already friends.', many_friends: 'The list of friends is full.', old_invite: 'This invite no longer works.', old_ask: 'This question has already changed.',
      have_pair: 'You already have a pair.', they_have_pair: 'This person already has a pair.', not_friends: 'You need to be friends first.', login: 'Please log in again.', other_account: 'Another account is open here. Please log in again.', other: 'Something went wrong. Try again.',
    },
  },
});

export const errorText = e => t('errors')[e?.code] || t('errors').other;
