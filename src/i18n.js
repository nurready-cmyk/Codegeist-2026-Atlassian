/** Shared EN/RU/ES dictionary: used by the backend (Jira texts, proof page) and the dashboard bundle. */
export const LANGS = ['en', 'ru', 'es'];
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
  p_comment: 'Comment (optional)', p_photo: 'Photo proof', p_take: 'Take a photo', c_title: 'Contact the location', c_call: 'Call', c_sms: 'SMS', c_email: 'Email', c_hint: 'Choose how to reach the location. The message with the form link is ready.', c_none: 'No phone or email on file for this location. Copy the message and send it any way you like.', c_message: 'Message for the location:', c_copy: 'Copy message', c_copied: 'Copied', c_expired: 'This contact page has expired. Open it again from the Wavefront dashboard.', p_photo_hint: 'Only a fresh photo from the camera counts as proof. It is compressed on your phone and attached to the head office task.',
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
  j_done_guard: 'Wavefront: this issue was moved to Done, but only {v} of {n} locations ({p}%) have proven the change "{c}". Shipped is not delivered yet. See Apps → Wavefront.',
  j_delivered: 'Wavefront: all {n} locations have proven the change "{c}". Shipped is now delivered.',
  j_status: 'Wavefront rollout status',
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
  p_comment: 'Комментарий (необязательно)', p_photo: 'Фото-доказательство', p_take: 'Сделать фото', c_title: 'Связаться с точкой', c_call: 'Позвонить', c_sms: 'SMS', c_email: 'Email', c_hint: 'Выберите, как связаться с точкой. Сообщение со ссылкой на форму уже готово.', c_none: 'У точки не указан телефон или email. Скопируйте сообщение и отправьте любым способом.', c_message: 'Сообщение для точки:', c_copy: 'Скопировать сообщение', c_copied: 'Скопировано', c_expired: 'Срок этой страницы истёк. Откройте её снова из Wavefront.', p_photo_hint: 'Доказательство — только свежее фото с камеры. Оно сжимается на телефоне и прикрепляется к задаче офиса.',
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
  j_done_guard: 'Wavefront: задачу перевели в «Готово», но изменение «{c}» подтвердили только {v} из {n} точек ({p}%). Выпустили — ещё не значит, что дошло. Подробнее: Приложения → Wavefront.',
  j_delivered: 'Wavefront: изменение «{c}» подтвердили все {n} точек. Теперь дошло.',
  j_status: 'Статус внедрения Wavefront',
  j_source: 'Исходная задача', j_ra_failed: 'Ре-аудит НЕ пройден', j_ra_default: 'результат не сохранился', j_ra_next: 'Повторите внедрение и отправьте новое подтверждение по той же ссылке.',
};

const es = {
  cause_pos_not_updated: "Sede: no llegó la actualización del TPV / caja",
  cause_no_materials: "Sede: no llegaron materiales o stock",
  cause_staff_not_trained: "Sede: personal sin formación",
  cause_price_not_loaded: "Sede: precios no cargados",
  cause_store_overload: "Local: sin capacidad (personal sobrecargado)",
  cause_store_forgot: "Local: no hecho, sin motivo",
  cause_other: "Otro (ver comentario)",
  st_assigned: "Sin prueba aún",
  st_submitted: "Pendiente de revisión",
  st_verified: "Verificado",
  st_rejected: "Rechazado",
  st_reaudit_pending: "Re-verificación abierta",
  st_reaudit_passed: "Re-verificación superada",
  st_reaudit_failed: "Re-verificación fallida",
  p_reference: "Debe verse así:",
  p_sent_back: "La sede lo devolvió. Corríjalo y envíelo de nuevo.",
  m_remind: "Recordatorio: seguimos esperando su prueba",
  p_title: "Prueba de implantación",
  p_location: "Local",
  p_due: "Fecha límite",
  p_done: "Qué está hecho en su local:",
  p_no_reqs: "No hay requisitos",
  p_why: "Si algo NO está hecho, ¿por qué?",
  p_all_done: "Todo está hecho",
  p_comment: "Comentario (opcional)",
  p_photo: "Foto de prueba", p_take: "Hacer una foto", c_title: "Contactar con el local", c_call: "Llamar", c_sms: "SMS", c_email: "Email", c_hint: "Elija cómo contactar con el local. El mensaje con el enlace al formulario está listo.", c_none: "El local no tiene teléfono ni email. Copie el mensaje y envíelo como prefiera.", c_message: "Mensaje para el local:", c_copy: "Copiar mensaje", c_copied: "Copiado", c_expired: "Esta página ha caducado. Ábrala de nuevo desde Wavefront.",
  p_photo_hint: "Solo cuenta como prueba una foto nueva de la cámara. Se comprime en su teléfono y se adjunta a la tarea de la sede.",
  p_send: "Enviar prueba",
  p_sending: "Enviando…",
  p_note: "Al pulsar Enviar confirma que la información es correcta.",
  p_add_photo: "Añada una foto",
  p_pick_cause: "Hay puntos sin marcar. Elija el motivo.",
  p_ok: "Recibido. La sede verá su prueba. ¡Gracias!",
  p_already: "La prueba ya se envió y está en revisión. Si es un error, contacte con la sede.",
  p_error: "Error",
  p_retry: "Puede intentarlo de nuevo sin riesgo.",
  e_link: "Este enlace no es válido o fue revocado. Pida uno nuevo a la sede.",
  e_expired: "Este enlace ha caducado. Pida uno nuevo a la sede.",
  e_missing: "Asignación no encontrada.",
  e_busy: "Demasiadas solicitudes. Espere unos minutos.",
  e_already: "La prueba ya se envió y está en revisión.",
  e_photo: "Se necesita una foto (unos 200 KB tras comprimirla).",
  e_not_image: "El archivo no es una imagen JPEG o PNG.",
  e_save: "No se pudo guardar la foto. Inténtelo de nuevo.",
  j_campaign: "Campaña de Wavefront",
  j_deadline: "Fecha límite",
  j_effect: "Efecto esperado por día y local",
  j_reqs: "Requisitos",
  j_location: "Local",
  j_do_by: "Completar antes de",
  j_proof_via: "Prueba: enlace personal de Wavefront",
  j_hq_title: "Bloqueo de la sede",
  j_campaign_word: "campaña",
  j_hq_body: "Causa sistémica indicada por los locales.",
  j_reminder: "Recordatorio de Wavefront: la prueba se envió con el motivo",
  j_action: "El responsable del local debe actuar.",
  j_rejected: "Prueba rechazada por el revisor",
  j_resend: "Envíela de nuevo con el mismo enlace.",
  j_no_comment: "sin comentario",
  j_reaudit: "Re-verificación",
  j_reaudit_body: "Re-verificación al azar de una implantación verificada. Compruebe que el resultado en el local sigue coincidiendo con la prueba.",
  j_done_guard: "Wavefront: esta incidencia pasó a Hecho, pero solo {v} de {n} locales ({p}%) han demostrado el cambio \"{c}\". Lanzado todavía no es entregado. Ver Apps → Wavefront.",
  j_delivered: "Wavefront: los {n} locales han demostrado el cambio \"{c}\". Ahora sí está entregado.",
  j_status: "Estado del despliegue de Wavefront",
  j_source: "Tarea original",
  j_ra_failed: "Re-verificación FALLIDA",
  j_ra_default: "el resultado no se mantuvo",
  j_ra_next: "Repita el cambio y envíe una nueva prueba con el mismo enlace.",
};

export const DICT = { en, ru, es };
export const t = (lang, key) => DICT[pickLang(lang)][key] ?? en[key] ?? key;
export const causeLabel = (lang, code) => (code ? t(lang, `cause_${code}`) : null);

/** A YYYY-MM-DD day written the local way ("December 20, 2026"); anything else is shown as given. */
export function longDate(day, lang = 'en') {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day))) return String(day ?? '');
  const d = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return String(day);
  return new Intl.DateTimeFormat({ en: 'en-US', ru: 'ru-RU', es: 'es-ES' }[pickLang(lang)], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d).replace(/\s*г\.$/, '');
}

export function money(amount, currency = 'USD', lang = 'en') {
  return new Intl.NumberFormat({ en: 'en-US', ru: 'ru-RU', es: 'es-ES' }[pickLang(lang)], {
    style: 'currency', currency: CURRENCIES.includes(currency) ? currency : 'USD', maximumFractionDigits: 0,
  }).format(Math.round(amount || 0));
}
