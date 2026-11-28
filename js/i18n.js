// UI strings (ru, en) and locale helpers. All UI text lives here.

const STRINGS = {
  ru: {
    refresh: 'Обновить курсы',
    shareResult: 'Поделиться результатом',
    copyResult: 'Скопировать результат',
    settings: 'Настройки',
    ratesAsOf: 'Курсы на {date}',
    notUpdated: '(не обновлено)',
    loadingRates: 'Загрузка курсов…',
    noRatesYet: 'Курсов пока нет. Подключитесь к интернету один раз.',
    retry: 'Повторить',
    noRate: 'нет курса',
    error: 'Ошибка в выражении',
    addOrReorder: '+ Добавить или упорядочить валюты',
    rowAmount: '{name}, сумма {amount}',
    rowInfo: '{name}, подробнее',
    pinned: 'Закреплена',
    keypadHide: 'Скрыть клавиатуру',
    keypadShow: 'Показать клавиатуру',
    kBack: 'Стереть',
    kClear: 'Очистить',
    kDivide: 'Разделить',
    kMultiply: 'Умножить',
    kMinus: 'Минус',
    kPlus: 'Плюс',
    kEquals: 'Ввод',
    kDecimal: 'Десятичный разделитель',
    kOpen: 'Открывающая скобка',
    kClose: 'Закрывающая скобка',
    copied: 'Скопировано',
    copiedValue: 'Скопировано: {value}',
    copyFailed: 'Не удалось скопировать',
    couldNotUpdate: 'Не удалось обновить курсы',
    upToDate: 'Курсы актуальны',
    updateAvailable: 'Доступно обновление',
    reload: 'Перезагрузить',
    listUpdated: 'Список обновлён',
    didNotFit: 'Не поместилось валют: {n} (максимум 20)',
    linkInvalid: 'В ссылке нет известных валют',
    firstRunHint: 'Нажмите на сумму, чтобы ввести её в этой валюте. Нажмите на название, чтобы узнать больше.',
    installHint: 'Установка: Поделиться → На экран «Домой». Установленное приложение дольше хранит список и курсы.',
    dismiss: 'Закрыть',
    close: 'Закрыть',
    currencies: 'Валюты',
    searchPlaceholder: 'Поиск: код, название, страна',
    yourList: 'Ваш список',
    addCurrency: 'Добавить валюту',
    moveCode: 'Переместить {code}',
    pinCode: 'Закрепить {code}',
    unpinCode: 'Открепить {code}',
    removeCode: 'Удалить {code}',
    addCode: 'Добавить {code}',
    limitReached: 'В списке уже 20 валют, это максимум',
    nothingFound: 'Ничего не найдено',
    names: 'Названия',
    usedIn: 'Где используется',
    howWritten: 'Как пишут цены',
    rate: 'Курс',
    disclaimer: 'Среднерыночный справочный курс. В банках и обменниках курс другой.',
    language: 'Язык',
    langAuto: 'Авто',
    alwaysMinor: 'Всегда показывать копейки и центы',
    learnMode: 'Показывать все названия в списке',
    shareFormat: 'Формат текста',
    shareCodes: 'Коды валют',
    shareLocal: 'Местная запись',
    includeDate: 'Добавлять дату курсов',
    shareList: 'Поделиться списком (ссылка)',
    shareListHint:
      'На iPhone установленное приложение хранит данные отдельно от Safari. Если друг открыл ссылку в Safari или в мессенджере, пусть скопирует её и вставит в поле ниже в установленном приложении.',
    openShared: 'Открыть присланный список',
    pasteLink: 'Вставьте ссылку',
    open: 'Открыть',
    about: 'О приложении',
    version: 'Версия {v}',
    ratesSource: 'Источник курсов:',
    aboutReference: 'Курсы справочные и могут отличаться от курса вашего банка.',
    aboutPrivacy:
      'Данные не покидают устройство, кроме запросов курсов во время использования (не чаще раза в час).',
    storageUnavailable: 'Настройки не будут сохранены на этом устройстве.',
    notePlaceholder: 'Заметка, например ужин',
    share: 'Отправить',
    copy: 'Копировать',
    sharedList: 'Присланный список',
    sharedListBody: 'Присланный список: {codes}',
    replaceList: 'Заменить мой список',
    addMissing: 'Добавить недостающие',
    cancel: 'Отмена',
  },
  en: {
    refresh: 'Refresh rates',
    shareResult: 'Share result',
    copyResult: 'Copy result',
    settings: 'Settings',
    ratesAsOf: 'Rates as of {date}',
    notUpdated: '(not updated)',
    loadingRates: 'Loading rates…',
    noRatesYet: 'No rates yet. Connect to the internet once.',
    retry: 'Retry',
    noRate: 'no rate',
    error: 'Error in expression',
    addOrReorder: '+ Add or reorder currencies',
    rowAmount: '{name}, amount {amount}',
    rowInfo: '{name}, details',
    pinned: 'Pinned',
    keypadHide: 'Hide keypad',
    keypadShow: 'Show keypad',
    kBack: 'Backspace',
    kClear: 'Clear',
    kDivide: 'Divide',
    kMultiply: 'Multiply',
    kMinus: 'Minus',
    kPlus: 'Plus',
    kEquals: 'Enter',
    kDecimal: 'Decimal separator',
    kOpen: 'Open parenthesis',
    kClose: 'Close parenthesis',
    copied: 'Copied',
    copiedValue: 'Copied: {value}',
    copyFailed: 'Could not copy',
    couldNotUpdate: 'Could not update rates',
    upToDate: 'Rates are up to date',
    updateAvailable: 'Update available',
    reload: 'Reload',
    listUpdated: 'List updated',
    didNotFit: '{n} currencies did not fit (limit 20)',
    linkInvalid: 'No known currencies in this link',
    firstRunHint: 'Tap an amount to type in that currency. Tap a name to learn more.',
    installHint: 'Install: Share → Add to Home Screen. Installed apps keep your list and rates longer.',
    dismiss: 'Dismiss',
    close: 'Close',
    currencies: 'Currencies',
    searchPlaceholder: 'Search: code, name, country',
    yourList: 'Your list',
    addCurrency: 'Add currency',
    moveCode: 'Move {code}',
    pinCode: 'Pin {code}',
    unpinCode: 'Unpin {code}',
    removeCode: 'Remove {code}',
    addCode: 'Add {code}',
    limitReached: 'Your list has 20 currencies, the maximum',
    nothingFound: 'Nothing found',
    names: 'Names',
    usedIn: 'Used in',
    howWritten: 'How prices are written',
    rate: 'Rate',
    disclaimer: 'Mid-market reference rate. Banks and exchange offices differ.',
    language: 'Language',
    langAuto: 'Auto',
    alwaysMinor: 'Always show cents and minor units',
    learnMode: 'Show all names in the list',
    shareFormat: 'Share format',
    shareCodes: 'Currency codes',
    shareLocal: 'Local notation',
    includeDate: 'Include rate date',
    shareList: 'Share my list (link)',
    shareListHint:
      'On iPhone the installed app keeps its data apart from Safari. If a friend opened the link in Safari or a messenger, they can copy it and paste it into the field below inside the installed app.',
    openShared: 'Open a shared list',
    pasteLink: 'Paste the link',
    open: 'Open',
    about: 'About',
    version: 'Version {v}',
    ratesSource: 'Rates source:',
    aboutReference: 'Rates are reference rates and can differ from your bank.',
    aboutPrivacy: 'No data leaves your device except requests for rates while you use the app (at most once an hour).',
    storageUnavailable: 'Settings will not be saved on this device.',
    notePlaceholder: 'Note, e.g. dinner',
    share: 'Share',
    copy: 'Copy',
    sharedList: 'Shared list',
    sharedListBody: 'Shared list: {codes}',
    replaceList: 'Replace my list',
    addMissing: 'Add missing to my list',
    cancel: 'Cancel',
  },
};

let current = 'en';

export function setLang(lang) {
  current = STRINGS[lang] ? lang : 'en';
}

export function getLang() {
  return current;
}

/** t('ratesAsOf', { date }) */
export function t(key, params) {
  let s = STRINGS[current][key] ?? STRINGS.en[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** 'auto' | 'ru' | 'en' -> 'ru' | 'en' */
export function resolveLang(setting, languages = []) {
  if (setting === 'ru' || setting === 'en') return setting;
  const first = languages.find((l) => typeof l === 'string');
  return first && first.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

export function uiLocale(lang) {
  return lang === 'ru' ? 'ru-RU' : 'en-GB';
}

export function formatRatesDate(ms, lang, withTime = true) {
  const opts = { day: 'numeric', month: 'short', year: 'numeric' };
  if (withTime) Object.assign(opts, { hour: '2-digit', minute: '2-digit' });
  return new Intl.DateTimeFormat(uiLocale(lang), opts).format(new Date(ms));
}
