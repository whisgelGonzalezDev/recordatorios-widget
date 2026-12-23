// Recordatorios: avisos por correo.
// Solo LEE las copias de tu Drive y te envía un correo a tu propia cuenta.
// Para activarlo, elige "activar" arriba y pulsa "Ejecutar".

var COPIA = /^recordatorios-\d{4}-\d{2}-\d{2}\.json$/;
var DIA = 24 * 60 * 60 * 1000;

function activar() {
  var copy = leerCopia();
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'revisar') ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('revisar').timeBased().everyHours(1).create();

  var now = ahora();
  var due = dueItems(copy.data, now.today);
  var body = 'Los avisos por correo quedaron activados.\n\n';
  body += due.length === 0 ? 'Ahora mismo no hay nada por atender.' : buildMail(due, now.today, copy.date).body;
  if (!copy.data.settings.emailAlerts) {
    body += '\n\nAtención: en la app, "Avisarme por correo" aún no está encendido o no se ha sincronizado.';
  }
  enviar('Recordatorios: correo de prueba', body);
}

// Se ejecuta sola cada hora.
function revisar() {
  var props = PropertiesService.getUserProperties();
  var now = ahora();
  var copy;
  try {
    copy = leerCopia();
  } catch (error) {
    avisarSinCopia(props, now.today, error);
    return;
  }
  props.deleteProperty('fallaDesde');
  if (decide(copy.data, now, props.getProperty('ultimoEnvio')) !== 'send') return;

  var mail = buildMail(dueItems(copy.data, now.today), now.today, copy.date);
  enviar(mail.subject, mail.body);
  props.setProperty('ultimoEnvio', now.today);
}

function avisarSinCopia(props, today, error) {
  var since = Number(props.getProperty('fallaDesde'));
  if (!since) {
    props.setProperty('fallaDesde', String(Date.now()));
    return;
  }
  if (Date.now() - since < DIA || props.getProperty('avisoFalla') === today) return;
  enviar(
    'Recordatorios: no pude leer tus datos',
    error.message + '\n\nAbre la app en tu PC y revisa la copia automática en Ajustes.'
  );
  props.setProperty('avisoFalla', today);
}

function enviar(subject, body) {
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), subject, body);
}

function ahora() {
  var date = new Date();
  var zone = Session.getScriptTimeZone();
  return {
    today: Utilities.formatDate(date, zone, 'yyyy-MM-dd'),
    minutes: Number(Utilities.formatDate(date, zone, 'H')) * 60 + Number(Utilities.formatDate(date, zone, 'm'))
  };
}

function leerCopia() {
  var found = DriveApp.searchFiles("title contains 'recordatorios-' and trashed = false and 'me' in owners");
  var files = [];
  while (found.hasNext()) {
    var file = found.next();
    files.push({ name: file.getName(), updated: file.getLastUpdated().getTime(), file: file });
  }
  var latest = pickLatest(files);
  if (!latest) {
    throw new Error('No encontré ninguna copia en tu Drive. Revisa que la carpeta de la copia automática esté en Google Drive y ya se haya sincronizado.');
  }
  var data = null;
  try {
    data = JSON.parse(latest.file.getBlob().getDataAsString('UTF-8'));
  } catch (error) {
    data = null;
  }
  if (!data || !Array.isArray(data.items) || !data.settings) {
    throw new Error('La copia más reciente (' + latest.name + ') está incompleta o dañada.');
  }
  return { data: data, date: latest.name.slice(16, 26) };
}

function pickLatest(files) {
  var copies = files.filter(function (f) { return COPIA.test(f.name); });
  copies.sort(function (a, b) { return b.name.localeCompare(a.name) || b.updated - a.updated; });
  return copies[0] || null;
}

function diasEntre(from, to) {
  return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / DIA);
}

function dueItems(data, today) {
  return data.items.filter(function (item) {
    return !item.completed && diasEntre(today, item.dueDate) <= item.leadDays;
  });
}

function fechaCorta(iso) {
  return iso.split('-').reverse().join('/');
}

function cuando(days) {
  var unit = Math.abs(days) === 1 ? ' día' : ' días';
  if (days < 0) return 'venció hace ' + -days + unit;
  if (days === 0) return 'vence hoy';
  return 'vence en ' + days + unit;
}

function buildMail(items, today, copyDate) {
  var sorted = items.slice().sort(function (a, b) {
    return a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name);
  });
  var lines = sorted.map(function (item) {
    var amount = typeof item.amount === 'number' ? ' · ' + item.amount + ' ' + (item.currency || '') : '';
    return '- ' + item.name + ': ' + cuando(diasEntre(today, item.dueDate)) + ' (' + fechaCorta(item.dueDate) + ')' + amount;
  });
  return {
    subject: 'Recordatorios: ' + sorted.length + ' por atender',
    body: lines.join('\n') + '\n\nDatos de tu copia del ' + fechaCorta(copyDate) + '.'
  };
}

function decide(data, now, lastSent) {
  if (!data.settings.emailAlerts) return 'off';
  var parts = String(data.settings.dailyTime || '09:00').split(':');
  if (now.minutes < Number(parts[0]) * 60 + Number(parts[1]) || lastSent === now.today) return 'wait';
  return dueItems(data, now.today).length > 0 ? 'send' : 'nothing';
}
