// Recordatorios: avisos por correo.
// Solo LEE las copias de tu Drive. Te envía un correo a ti y, a las personas que
// marques en un recordatorio, solo lo suyo.
// Para activarlo, elige "activar" arriba y pulsa "Ejecutar".

var COPIA = /^recordatorios-\d{4}-\d{2}-\d{2}\.json$/;
var DIA = 24 * 60 * 60 * 1000;
// Commas and semicolons are excluded: MailApp would read them as several recipients.
var CORREO = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

function activar() {
  var copy = leerCopia();
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'revisar') ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('revisar').timeBased().everyHours(1).create();

  var now = ahora();
  var due = dueItems(copy.data, now.today);
  var body = 'Los avisos por correo quedaron activados.\n';
  body += 'Hora según Google: ' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'HH:mm') +
    ' (' + Session.getScriptTimeZone() + '). Si no es tu hora, cámbiala en Configuración del proyecto.\n\n';
  body += due.length === 0 ? 'Ahora mismo no hay nada por atender.' : buildMail(due, now.today, copy.date).body;
  if (!copy.data.settings.emailAlerts) {
    body += '\n\nAtención: en la app, "Avisarme por correo" aún no está encendido o no se ha sincronizado.';
  }
  var count = personas(copy.data).length;
  body += '\n\nPuede avisar a ' + count + (count === 1 ? ' persona.' : ' personas.');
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
  props.setProperty('encendido', copy.data.settings.emailAlerts ? 'si' : 'no');
  if (decide(copy.data, now, props.getProperty('ultimoEnvio')) === 'send') {
    var mail = buildMail(dueItems(copy.data, now.today), now.today, copy.date);
    enviar(mail.subject, mail.body);
    props.setProperty('ultimoEnvio', now.today);
  }
  if (copy.data.settings.emailAlerts && esHora(copy.data, now)) avisarPersonas(props, copy.data, now.today);
}

function personas(data) {
  return (data.people || []).filter(function (p) { return p && CORREO.test(p.email); });
}

function avisarPersonas(props, data, today) {
  var states = {};
  props.getKeys().forEach(function (key) {
    if (key.indexOf('p:') === 0) states[key.slice(2)] = JSON.parse(props.getProperty(key));
  });
  var result = peopleMails(data, today, states);
  var failed = [];
  result.mails.forEach(function (mail) {
    try {
      MailApp.sendEmail(mail.person.email, mail.subject, mail.body);
    } catch (error) {
      failed.push(mail.person.name + ' (' + mail.person.email + '): ' + error.message);
      // Only today's items stay marked: the rest are tried again tomorrow, not every hour.
      var sent = result.states[mail.person.id].sent;
      mail.items.forEach(function (item) {
        var key = item.id + '|' + item.dueDate;
        if (sent[key] !== 'hoy') delete sent[key];
      });
    }
  });
  Object.keys(states).forEach(function (id) {
    if (!result.states[id]) props.deleteProperty('p:' + id);
  });
  Object.keys(result.states).forEach(function (id) {
    props.setProperty('p:' + id, JSON.stringify(result.states[id]));
  });
  if (failed.length > 0) enviar('Recordatorios: no pude avisar a alguien', failed.join('\n'));
}

function peopleMails(data, today, states) {
  var mails = [];
  var next = {};
  personas(data).forEach(function (person) {
    var previous = states[person.id] || { day: null, sent: {} };
    var marked = data.items.filter(function (item) {
      return (item.notify || []).indexOf(person.id) !== -1;
    });
    // Rebuilt from the current marks, so old periods and deleted reminders drop out.
    var sent = {};
    var pending = [];
    var urgent = false;
    marked.forEach(function (item) {
      var key = item.id + '|' + item.dueDate;
      if (previous.sent[key]) sent[key] = previous.sent[key];
      var days = diasEntre(today, item.dueDate);
      if (item.completed || days < 0 || days > item.leadDays) return;
      var stage = days === 0 ? 'hoy' : 'aviso';
      if (sent[key] === stage || sent[key] === 'hoy') return;
      pending.push({ item: item, key: key, stage: stage });
      if (stage === 'hoy') urgent = true;
    });

    // One mail a day, except for something due today that was marked after it went out.
    var day = previous.day;
    if (pending.length > 0 && (day !== today || urgent)) {
      var items = pending.map(function (p) { return p.item; });
      pending.forEach(function (p) { sent[p.key] = p.stage; });
      day = today;
      var mail = personMail(person, items, today);
      mails.push({ person: person, items: items, subject: mail.subject, body: mail.body });
    }
    next[person.id] = { day: day, sent: sent };
  });
  return { mails: mails, states: next };
}

function personMail(person, items, today) {
  var sorted = ordenados(items);
  var first = sorted[0];
  var subject = sorted.length > 1
    ? 'Recordatorio: ' + sorted.length + ' pagos por vencer'
    : 'Recordatorio: ' + first.name +
      (first.dueDate === today ? ' vence hoy' : ' vence el ' + fechaCorta(first.dueDate).slice(0, 5));
  var lines = sorted.map(function (item) { return linea(item, today); });
  return { subject: subject, body: 'Hola ' + person.name + ',\n\n' + lines.join('\n') };
}

function ordenados(items) {
  return items.slice().sort(function (a, b) {
    return a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name);
  });
}

function linea(item, today) {
  var amount = typeof item.amount === 'number' ? ' · ' + item.amount + ' ' + (item.currency || '') : '';
  return '- ' + item.name + ': ' + cuando(diasEntre(today, item.dueDate)) + ' (' + fechaCorta(item.dueDate) + ')' + amount;
}

function avisarSinCopia(props, today, error) {
  if (props.getProperty('encendido') === 'no') return;
  var since = Number(props.getProperty('fallaDesde'));
  if (!since) {
    props.setProperty('fallaDesde', String(Date.now()));
    return;
  }
  // One mail a day in total, whether it is a reminder or this notice.
  if (Date.now() - since < DIA || props.getProperty('ultimoEnvio') === today) return;
  enviar(
    'Recordatorios: no pude leer tus datos',
    error.message + '\n\nAbre la app en tu PC y revisa la copia automática en Ajustes.'
  );
  props.setProperty('ultimoEnvio', today);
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
  // A copy dated in the future (a PC clock that was ahead) must not hide the current one.
  var zone = Session.getScriptTimeZone();
  var latest = pickLatest(files, Utilities.formatDate(new Date(Date.now() + DIA), zone, 'yyyy-MM-dd'));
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
  return { data: data, date: latest.name.slice(14, 24) };
}

function pickLatest(files, maxDate) {
  var copies = files.filter(function (f) {
    return COPIA.test(f.name) && (!maxDate || f.name.slice(14, 24) <= maxDate);
  });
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
  var sorted = ordenados(items);
  var lines = sorted.map(function (item) { return linea(item, today); });
  return {
    subject: 'Recordatorios: ' + sorted.length + ' por atender',
    body: lines.join('\n') + '\n\nDatos de tu copia del ' + fechaCorta(copyDate) + '.'
  };
}

function decide(data, now, lastSent) {
  if (!data.settings.emailAlerts) return 'off';
  if (!esHora(data, now) || lastSent === now.today) return 'wait';
  return dueItems(data, now.today).length > 0 ? 'send' : 'nothing';
}

function esHora(data, now) {
  var parts = String(data.settings.dailyTime || '09:00').split(':');
  // The hourly run has no fixed minute: after 23:00 there might be no run left in the day.
  return now.minutes >= Math.min(Number(parts[0]) * 60 + Number(parts[1]), 23 * 60);
}
