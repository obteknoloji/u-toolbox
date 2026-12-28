import { getDictionary } from '../utils/i18n.js';

export function initPcHistory({ openSub, closeSub }) {
  const subViewPcHistory = document.getElementById('subview-pc-history');
  document.getElementById('btn-open-pc-history')?.addEventListener('click', () => {
    openSub(subViewPcHistory);
    loadPcHistory();
  });
  document.getElementById('btn-back-pc-history')?.addEventListener('click', () => closeSub(subViewPcHistory));

  async function loadPcHistory() {
    const currentDictionary = getDictionary();
    const container = document.getElementById('gantt-container');
    const content = document.getElementById('pc-history-content');
    const loading = document.getElementById('pc-history-loading');

    loading.style.display = 'flex';
    content.classList.add('hidden');
    container.innerHTML = '';

    let events = [];
    if (window.electronAPI) events = await window.electronAPI.getPcUsageHistory();

    events.sort((a, b) => new Date(a.Time) - new Date(b.Time));

    let sessions = [];
    let currentSession = null;

    for (let ev of events) {
      const date = new Date(ev.Time);
      if (ev.Id === 6005 || ev.Id === 1) {
        if (!currentSession) {
          currentSession = { start: date, end: null };
        }
      } else if (ev.Id === 6006 || ev.Id === 42) {
        if (currentSession) {
          currentSession.end = date;
          sessions.push(currentSession);
          currentSession = null;
        }
      }
    }
    if (currentSession) {
      currentSession.end = new Date();
      sessions.push(currentSession);
    }

    function splitSessionAcrossDays(start, end) {
      let current = new Date(start);
      let pieces = [];
      while (current < end) {
        let nextMidnight = new Date(current);
        nextMidnight.setHours(24, 0, 0, 0);
        let pieceEnd = nextMidnight < end ? nextMidnight : end;
        pieces.push({ start: new Date(current), end: new Date(pieceEnd) });
        current = new Date(nextMidnight);
      }
      return pieces;
    }

    const formatDayKey = (d) => {
      const tzDate = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
      return tzDate.toISOString().split('T')[0];
    };

    let dailyData = {};
    for (let s of sessions) {
      let pieces = splitSessionAcrossDays(s.start, s.end);
      for (let p of pieces) {
        let dayKey = formatDayKey(p.start);
        if (!dailyData[dayKey]) dailyData[dayKey] = { date: p.start, blocks: [] };
        dailyData[dayKey].blocks.push(p);
      }
    }

    let sortedDays = Object.keys(dailyData).sort().reverse();
    const tr = window.appTranslations || {};
    const getLbl = (k, f) => tr[k] ? tr[k] : f;

    let html = `
        <div class="gantt-header">
           <span>00:00</span><span>03:00</span><span>06:00</span><span>09:00</span>
           <span>12:00</span><span>15:00</span><span>18:00</span><span>21:00</span><span>24:00</span>
        </div>
      `;

    let totalSeconds = 0;
    for (let dayKey of sortedDays) {
      const dayInfo = dailyData[dayKey];
      const localeOpts = window.currentLang === 'en' ? 'en-US' : 'tr-TR';
      const options = window.currentLang === 'en'
        ? { month: 'short', day: 'numeric', weekday: 'short' }
        : { day: 'numeric', month: 'short', weekday: 'short' };
      const dateStr = dayInfo.date.toLocaleDateString(localeOpts, options);

      let rowHtml = `<div class="gantt-row"><div class="gantt-label">${dateStr}</div><div class="gantt-track">`;
      let dailySeconds = 0;

      for (let b of dayInfo.blocks) {
        const startOfDay = new Date(b.start);
        startOfDay.setHours(0, 0, 0, 0);

        const startSec = (b.start - startOfDay) / 1000;
        const endSec = (b.end - startOfDay) / 1000;
        const totalSec = 86400;

        dailySeconds += (endSec - startSec);

        const leftPct = (startSec / totalSec) * 100;
        const widthPct = ((endSec - startSec) / totalSec) * 100;

        const timeOpts = { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false };
        const timeRangeStr = b.start.toLocaleTimeString([], timeOpts) + ' - ' + b.end.toLocaleTimeString([], timeOpts);

        const blockDurationSec = Math.max(0, Math.round(endSec - startSec));
        const bHrs = Math.floor(blockDurationSec / 3600);
        const bMins = Math.floor((blockDurationSec % 3600) / 60);
        const bSecs = blockDurationSec % 60;
        const isTr = (window.currentLang || '').startsWith('tr') || !window.currentLang;

        let parts = [];
        if (bHrs > 0) parts.push(isTr ? `${bHrs} saat` : `${bHrs} hr`);
        if (bMins > 0) parts.push(isTr ? `${bMins} dakika` : `${bMins} min`);
        if (bSecs > 0) parts.push(isTr ? `${bSecs} saniye` : `${bSecs} sec`);

        let durationText = parts.length > 0 ? parts.join(' ') : (isTr ? '0 saniye' : '0 sec');

        rowHtml += `<div class="gantt-bar" style="left: ${leftPct}%; width: ${widthPct}%;">
                            <div class="gantt-tooltip">
                              <div class="gantt-tooltip-range"><i class="fa-regular fa-clock" style="font-size: 10px; opacity: 0.85;"></i><span>${timeRangeStr}</span></div>
                              <div class="gantt-tooltip-duration">${durationText}</div>
                            </div>
                          </div>`;
      }

      totalSeconds += dailySeconds;
      const hrs = Math.floor(dailySeconds / 3600);
      const mins = Math.floor((dailySeconds % 3600) / 60);
      const durationStr = `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;

      rowHtml += `</div><div class="gantt-duration" style="width: 50px; text-align: right; font-size: 13px; color: var(--text-main); font-weight: 500; margin-left: 12px; white-space: nowrap;">${durationStr}</div></div>`;
      html += rowHtml;
    }

    if (sortedDays.length === 0) {
      html = `<div style="text-align:center; padding: 20px; color:var(--text-muted);">${getLbl('pc_history_empty', 'Kayıt bulunamadı.')}</div>`;
    } else {
      const tHrs = Math.floor(totalSeconds / 3600);
      const tMins = Math.floor((totalSeconds % 3600) / 60);

      const avgSeconds = totalSeconds / sortedDays.length;
      const aHrs = Math.floor(avgSeconds / 3600);
      const aMins = Math.floor((avgSeconds % 3600) / 60);

      const isTr = (window.currentLang || '').startsWith('tr') || !window.currentLang;
      const formatDuration = (hours, minutes) => {
        if (isTr) {
          if (hours > 0 && minutes > 0) return `${hours} saat ${minutes} dakika`;
          if (hours > 0) return `${hours} saat`;
          return `${minutes} dakika`;
        } else {
          const hrUnit = hours === 1 ? 'hour' : 'hours';
          const minUnit = minutes === 1 ? 'min' : 'mins';
          if (hours > 0 && minutes > 0) return `${hours} ${hrUnit} ${minutes} ${minUnit}`;
          if (hours > 0) return `${hours} ${hrUnit}`;
          return `${minutes} ${minUnit}`;
        }
      };

      const totalFormatted = formatDuration(tHrs, tMins);
      const avgFormatted = formatDuration(aHrs, aMins);

      const rawTotalTitle = (currentDictionary && currentDictionary.pc_history_total_title) || (isTr ? 'Toplam Açık Süre (Son 1 Ay)' : 'Total Uptime (Last 1 Month)');
      const rawAvgTitle = (currentDictionary && currentDictionary.pc_history_avg_title) || (isTr ? 'Günlük Ortalama Süre' : 'Daily Average');
      const cleanTotalTitle = rawTotalTitle.replace(/:$/, '').trim();
      const cleanAvgTitle = rawAvgTitle.replace(/:$/, '').trim();

      html += `
            <div class="gantt-footer">
                <div class="gantt-stat-card">
                    <div class="gantt-stat-icon total">
                        <i class="fa-solid fa-hourglass-half"></i>
                    </div>
                    <div class="gantt-stat-content">
                        <div class="gantt-stat-label">${cleanTotalTitle}</div>
                        <div class="gantt-stat-value">${totalFormatted}</div>
                    </div>
                </div>
                <div class="gantt-stat-card">
                    <div class="gantt-stat-icon avg">
                        <i class="fa-solid fa-chart-line"></i>
                    </div>
                    <div class="gantt-stat-content">
                        <div class="gantt-stat-label">${cleanAvgTitle}</div>
                        <div class="gantt-stat-value">${avgFormatted}</div>
                    </div>
                </div>
            </div>
          `;
    }

    container.innerHTML = html;
    loading.style.display = 'none';
    content.classList.remove('hidden');
  }
}
