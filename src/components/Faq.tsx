import { useId, useState } from 'react';
import { faq, sectionIds } from '../content/site';
import { Icon } from '../shared/ui/Icon';

export function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const baseId = useId();

  return (
    <section className="section" id={sectionIds.faq} aria-labelledby="faq-title">
      <div className="container">
        <div className="section__head">
          <p className="section__eyebrow">{faq.eyebrow}</p>
          <h2 className="section__title" id="faq-title">
            {faq.title}
          </h2>
          <p className="section__lead">{faq.lead}</p>
        </div>

        <ul className="faq">
          {faq.items.map((item, index) => {
            const open = openIndex === index;
            const panelId = `${baseId}-panel-${index}`;
            const buttonId = `${baseId}-button-${index}`;

            return (
              <li className="faq__item" key={item.question}>
                <h3 className="faq__heading">
                  <button
                    type="button"
                    id={buttonId}
                    className="faq__trigger"
                    aria-expanded={open}
                    aria-controls={panelId}
                    onClick={() => setOpenIndex(open ? null : index)}
                  >
                    <span>{item.question}</span>
                    <Icon
                      name={open ? 'minimize' : 'plus'}
                      size={20}
                      className="faq__icon"
                    />
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  className="faq__panel"
                  hidden={!open}
                >
                  <p className="faq__answer">{item.answer}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
