import { plural, translator } from './i18n.js';

export const t = translator({
  ua: {
    tagline: 'Спокійні справи для рук, коли хочеться перепочити.',
    enter: 'Зайти', menu: 'Меню', settings: 'Налаштування',
    play: 'Грати', resume: 'Грати далі',
    at: (level, score) => `Рівень ${level}, ${score} ${plural(score, 'очко', 'очки', 'очок')}`,
    best: n => `Найкращий результат: ${n}`,
    week: 'Цей тиждень', weekdays: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'], played: 'була гра',
    row: n => `${n} ${plural(n, 'день', 'дні', 'днів')} поспіль`, all: n => `Усього ${n} ${plural(n, 'день', 'дні', 'днів')}`,
    language: 'Мова', sound: 'Звук', timer: 'Таймер у грі', days: 'Дні',
    on: 'Увімкнено', off: 'Вимкнено', daysRow: 'Поспіль', daysAll: 'Усі разом', daysOff: 'Не показувати',
    daysHelp: 'День рахується, коли пройдено хоча б один рівень.',
    local: 'Прогрес зберігається тільки в цьому браузері.',
    offlineReady: 'Тепер можна грати й без інтернету',
    failed: 'Гра не відкрилась. Перевір інтернет і спробуй ще раз.', retry: 'Спробувати ще раз',
  },
  en: {
    tagline: 'Calm things to do with your hands when you need a rest.',
    enter: 'Come in', menu: 'Menu', settings: 'Settings',
    play: 'Play', resume: 'Keep playing',
    at: (level, score) => `Level ${level}, ${score} points`,
    best: n => `Best score: ${n}`,
    week: 'This week', weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], played: 'played',
    row: n => `${n} day${n === 1 ? '' : 's'} in a row`, all: n => `${n} day${n === 1 ? '' : 's'} altogether`,
    language: 'Language', sound: 'Sound', timer: 'Timer in the game', days: 'Days',
    on: 'On', off: 'Off', daysRow: 'In a row', daysAll: 'All together', daysOff: "Don't show",
    daysHelp: 'A day counts when you finish at least one level.',
    local: 'Progress is saved only in this browser.',
    offlineReady: 'Ready to play offline',
    failed: 'The game did not open. Check the internet and try again.', retry: 'Try again',
  },
});
