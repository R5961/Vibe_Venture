import { leads as leadsContent, sectionIds } from '../../content/site';
import { Icon } from '../../shared/ui/Icon';
import { buildLeadsCsv } from './csv';
import { leadsRepository, type Lead } from './leadsRepository';
import { notifyLeadsChanged, useLeads } from './leadsStore';

const STAGE_LABELS: Record<Lead['stage'], string> = {
  idea: 'Идея',
  prototype: 'Прототип',
  mvp: 'MVP',
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return date.toLocaleDateString(leadsContent.dateLocale, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function downloadCsv(list: Lead[]) {
  const blob = new Blob([buildLeadsCsv(list)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'vibe-venture-leads.csv';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function LeadsList() {
  const { items, storageAvailable } = useLeads();

  function handleRemove(id: string) {
    try {
      leadsRepository.remove(id);
    } finally {
      notifyLeadsChanged();
    }
  }

  return (
    <section className="section" id={sectionIds.leads} aria-labelledby="leads-title">
      <div className="container">
        <div className="section__head">
          <p className="section__eyebrow">{leadsContent.eyebrow}</p>
          <h2 className="section__title" id="leads-title">
            {leadsContent.title}
          </h2>
          <p className="section__lead">{leadsContent.lead}</p>
        </div>

        {!storageAvailable && (
          <p className="form__warning" role="alert">
            {leadsContent.storageWarning}
          </p>
        )}

        {items.length === 0 ? (
          <p className="leads__empty">{leadsContent.empty}</p>
        ) : (
          <>
            <ul className="leads">
              {items.map((lead) => (
                <li className="leads__item" key={lead.id}>
                  <div className="leads__main">
                    <h3 className="leads__project">{lead.project}</h3>
                    <p className="leads__meta">
                      <span className="leads__stage">
                        {STAGE_LABELS[lead.stage] ?? lead.stage}
                      </span>
                      <span>{formatDate(lead.createdAt)}</span>
                      <span className="leads__status">{leadsContent.statusLabel}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn--ghost leads__remove"
                    onClick={() => handleRemove(lead.id)}
                    aria-label={leadsContent.removeAriaLabel(lead.project)}
                  >
                    <Icon name="close" size={18} />
                    <span aria-hidden="true">{leadsContent.removeLabel}</span>
                  </button>
                </li>
              ))}
            </ul>

            <button
              type="button"
              className="btn btn--secondary leads__download"
              onClick={() => downloadCsv(items)}
            >
              {leadsContent.downloadLabel}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
