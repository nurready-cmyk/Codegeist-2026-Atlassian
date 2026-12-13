/** Shared EN/RU dictionary: used by the backend (Jira texts, proof page) and the dashboard bundle. */
export const LANGS = ['en', 'ru'];
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'KZT'];
export const pickLang = (lang) => (LANGS.includes(lang) ? lang : 'en');

const en = {
  // failure causes
  cause_pos_not_updated: 'HQ: POS / register update not delivered',
  cause_no_materials: 'HQ: materials or stock not delivered',
  cause_staff_not_trained: 'HQ: staff not trained',
  cause_price_not_loaded: 'HQ: prices not loaded',
  cause_store_overload: 'Location: no capacity (staff overloaded)',
  cause_store_forgot: 'Location: not done, no reason',
  cause_other: 'Other (see comment)',
  // statuses
  st_assigned: 'No proof yet', st_submitted: 'Waiting for review', st_verified: 'Verified',
  st_rejected: 'Rejected', st_reaudit_pending: 'Re-audit open', st_reaudit_passed: 'Passed re-audit', st_reaudit_failed: 'Failed re-audit',
  // proof page
  p_reference: 'It should look like this:', p_sent_back: 'The head office sent this back. Please redo and send again.', m_remind: 'Reminder: we are still waiting for your proof', p_title: 'Proof of execution', p_location: 'Location', p_due: 'Due', p_done: 'What is done at your location:',
  p_no_reqs: 'No requirements listed', p_why: 'If something is NOT done, why:', p_all_done: 'Everything is done',
  p_comment: 'Comment (optional)', p_photo: 'Photo proof:', p_photo_hint: 'The photo is compressed on your phone and attached to the head office task.',
  p_send: 'Send proof', p_sending: 'Sending…', p_note: 'By pressing Send you confirm the information is accurate.',
  p_add_photo: 'Please add a photo', p_pick_cause: 'Some items are not ticked. Please choose the reason.',
  p_ok: 'Received. The head office will see your proof. Thank you!', p_already: 'Proof has already been sent and is being reviewed. If this is a mistake, contact the head office.',
  p_error: 'Error', p_retry: 'It is safe to try again.',
  e_link: 'This link is invalid or was revoked. Ask the head office for a new one.', e_expired: 'This link has expired. Ask the head office for a new one.',
  e_missing: 'Assignment not found.', e_busy: 'Too many requests. Wait a few minutes.', e_already: 'Proof was already sent and is being reviewed.',
  e_photo: 'A photo is required (about 200 KB after compression).', e_not_image: 'The file is not a JPEG or PNG image.', e_save: 'Could not save the photo. Please try again.',
  // Jira texts
  j_campaign: 'Wavefront campaign', j_deadline: 'Deadline', j_effect: 'Expected effect per day per location', j_reqs: 'Requirements',
  j_location: 'Location', j_do_by: 'Complete by', j_proof_via: 'Proof: personal Wavefront link',
  j_hq_title: 'HQ blocker', j_campaign_word: 'campaign', j_hq_body: 'Systemic cause reported by locations.',
  j_reminder: 'Wavefront reminder: proof was sent with the reason', j_action: 'The location manager needs to act.',
  j_rejected: 'Proof rejected by the reviewer', j_resend: 'Please send it again using the same link.', j_no_comment: 'no comment',
  j_reaudit: 'Re-audit', j_reaudit_body: 'Spot re-check of a verified rollout. Check that the result on site still matches the proof.',
  j_source: 'Original task', j_ra_failed: 'Re-audit FAILED', j_ra_default: 'the result did not hold', j_ra_next: 'Redo the change and send new proof using the same link.',
};

const ru = {
  cause_pos_not_updated: 'ЦО: не пришло обновление POS/кассы',
  cause_no_materials: 'ЦО: не доставлены материалы/товар',
  cause_staff_not_trained: 'ЦО: персонал не обучен',
  cause_price_not_loaded: 'ЦО: не загружены цены',
  cause_store_overload: 'Точка: не успеваем (загрузка персонала)',
  cause_store_forgot: 'Точка: не выполнили без причины',
  cause_other: 'Другое (комментарий)',
  st_assigned: 'Нет доказательства', st_submitted: 'Ждёт проверки', st_verified: 'Подтверждено',
  st_rejected: 'Отклонено', st_reaudit_pending: 'Идёт ре-аудит', st_reaudit_passed: 'Ре-аудит пройден', st_reaudit_failed: 'Ре-аудит провален',
  p_reference: 'Должно выглядеть так:', p_sent_back: 'Офис вернул подтверждение. Исправьте и отправьте заново.', m_remind: 'Напоминание: ждём ваше подтверждение', p_title: 'Подтверждение внедрения', p_location: 'Точка', p_due: 'Внедрить до', p_done: 'Что внедрено на вашей точке:',
  p_no_reqs: 'Требования не заданы', p_why: 'Если что-то НЕ внедрено — причина:', p_all_done: 'Всё внедрено',
  p_comment: 'Комментарий (необязательно)', p_photo: 'Фото-доказательство:', p_photo_hint: 'Фото сжимается на устройстве и прикрепляется к задаче офиса.',
  p_send: 'Отправить подтверждение', p_sending: 'Отправка…', p_note: 'Нажимая «Отправить», вы подтверждаете достоверность данных.',
  p_add_photo: 'Добавьте фото', p_pick_cause: 'Не все пункты отмечены. Выберите причину.',
  p_ok: 'Принято. Офис увидит ваше подтверждение. Спасибо!', p_already: 'Подтверждение уже отправлено и находится на проверке. Если это ошибка — свяжитесь с офисом.',
  p_error: 'Ошибка', p_retry: 'Повторная отправка безопасна.',
  e_link: 'Ссылка недействительна или отозвана. Запросите новую у офиса.', e_expired: 'Срок действия ссылки истёк. Запросите новую у офиса.',
  e_missing: 'Назначение не найдено.', e_busy: 'Слишком много запросов. Подождите несколько минут.', e_already: 'Подтверждение уже отправлено и находится на проверке.',
  e_photo: 'Нужно фото (около 200 КБ после сжатия).', e_not_image: 'Файл не является изображением (JPEG/PNG).', e_save: 'Не удалось сохранить фото. Попробуйте ещё раз.',
  j_campaign: 'Кампания Wavefront', j_deadline: 'Дедлайн', j_effect: 'Ожидаемый эффект в день на точку', j_reqs: 'Требования',
  j_location: 'Точка', j_do_by: 'Внедрить до', j_proof_via: 'Подтверждение: персональная ссылка Wavefront',
  j_hq_title: 'Сбой ЦО', j_campaign_word: 'кампания', j_hq_body: 'Системная причина, заявлена точками.',
  j_reminder: 'Напоминание Wavefront: подтверждение отправлено с причиной', j_action: 'Требуется действие управляющего точки.',
  j_rejected: 'Доказательство отклонено проверяющим', j_resend: 'Отправьте повторно по той же ссылке.', j_no_comment: 'без комментария',
  j_reaudit: 'Ре-аудит', j_reaudit_body: 'Выборочная повторная проверка: соответствует ли результат на месте подтверждению.',
  j_source: 'Исходная задача', j_ra_failed: 'Ре-аудит НЕ пройден', j_ra_default: 'результат не сохранился', j_ra_next: 'Повторите внедрение и отправьте новое подтверждение по той же ссылке.',
};

export const DICT = { en, ru };
export const t = (lang, key) => DICT[pickLang(lang)][key] ?? en[key] ?? key;
export const causeLabel = (lang, code) => (code ? t(lang, `cause_${code}`) : null);

export function money(amount, currency = 'USD', lang = 'en') {
  return new Intl.NumberFormat(pickLang(lang) === 'ru' ? 'ru-RU' : 'en-US', {
    style: 'currency', currency: CURRENCIES.includes(currency) ? currency : 'USD', maximumFractionDigits: 0,
  }).format(Math.round(amount || 0));
}
