import type { Decision } from '../../domain/meeting';
import { CardCarousel, CarouselCard } from './card-carousel';

// Una tarjeta por decisión, con el porqué y lo que se descartó (si se dijo)
export function DecisionCards({ decisions }: { decisions: Decision[] }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <h3 className="text-lg font-semibold text-slate-900">Decisiones</h3>
      {decisions.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No se tomó ninguna decisión.</p>
      ) : (
        <CardCarousel label="Decisiones">
          {decisions.map((decision, index) => (
            <CarouselCard key={`${index}-${decision.que}`}>
              <p className="font-medium text-slate-900">{decision.que}</p>
              {decision.porQue && (
                <p className="mt-2 text-sm text-slate-600">
                  <span className="font-medium text-slate-700">Por qué: </span>
                  {decision.porQue}
                </p>
              )}
              {decision.alternativasDescartadas.length > 0 && (
                <p className="mt-2 text-sm text-slate-600">
                  <span className="font-medium text-slate-700">Descartado: </span>
                  {decision.alternativasDescartadas.join('; ')}
                </p>
              )}
              {decision.quienDecide && (
                <div className="mt-auto pt-3 text-xs">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">Decide {decision.quienDecide}</span>
                </div>
              )}
            </CarouselCard>
          ))}
        </CardCarousel>
      )}
    </section>
  );
}
