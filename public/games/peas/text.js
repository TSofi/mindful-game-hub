import { plural, translator } from '../../js/i18n.js';

const peasUa = n => `${n} ${plural(n, 'зернина', 'зернини', 'зернин')}`;

export const t = translator({
  ua: {
    level: n => `Рівень ${n}`, score: 'налущено', left: 'стручків', menu: 'Меню', pause: 'Пауза', bowl: 'миска', basket: 'лушпиння',
    table: 'Стіл зі стручками. Проводь по них мишкою або пальцем.',
    title: 'Полущи горох', play: 'Почати', paused: 'Пауза', pausedBody: 'Горох нікуди не тікає. Майже.', resume: 'Грати далі',
    how: ['Проведи вздовж стручка, і він відкриється.', 'Проведи ще раз, і горошини вистрибнуть у миску.', 'Порожній стручок перетягни в кошик.'],
    hints: { open: 'проведи вздовж стручка', out: 'проведи ще раз', basket: 'порожній стручок у кошик', loose: 'поклади втікачів у миску' },
    again: 'Рівень спочатку', fresh: 'Нова гра з рівня 1', sure: 'Точно почати з рівня 1?', sound: 'Звук', on: 'увімк.', off: 'вимк.',
    done: n => `Рівень ${n} полущено`, got: n => `${peasUa(n)} за цей рівень`, all: n => `Усього ${peasUa(n)}`,
    nextUp: 'Далі', next: 'Наступний рівень', kinds: { pea: 'Зелений горошок', bean: 'Квасоля', purple: 'Фіолетовий горох', mix: 'Усе разом' },
  },
  en: {
    level: n => `Level ${n}`, score: 'shelled', left: 'pods', menu: 'Menu', pause: 'Pause', bowl: 'bowl', basket: 'empty pods',
    table: 'A table with pods. Move along them with a mouse or a finger.',
    title: 'Shell the peas', play: 'Start', paused: 'Paused', pausedBody: 'The peas are not running away. Mostly.', resume: 'Keep playing',
    how: ['Slide along a pod to open it.', 'Slide once more, and the peas jump into the bowl.', 'Drag the empty pod into the basket.'],
    hints: { open: 'slide along the pod', out: 'slide once more', basket: 'empty pod into the basket', loose: 'put the runaways into the bowl' },
    again: 'Restart the level', fresh: 'New game from level 1', sure: 'Really start from level 1?', sound: 'Sound', on: 'on', off: 'off',
    done: n => `Level ${n} is done`, got: n => `${n} from this level`, all: n => `${n} in total`,
    nextUp: 'Next', next: 'Next level', kinds: { pea: 'Green peas', bean: 'Beans', purple: 'Purple-podded peas', mix: 'All together' },
  },
});
