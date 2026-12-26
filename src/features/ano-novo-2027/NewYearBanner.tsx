import { useNewYearCampaign } from "./NewYearContext";

function ClosedDates() {
  return (
    <>
      <time dateTime="2026-12-31">31/12</time> a{" "}
      <time dateTime="2027-01-03">03/01</time>
    </>
  );
}

export function NewYearBanner() {
  const { active, storesClosed, showSaturdayHours } = useNewYearCampaign();
  if (!active) return null;

  return (
    <aside
      className="new-year-banner print:hidden"
      aria-label="Ano Novo 2027 e horários das duas lojas"
    >
      <div className="new-year-greeting">
        <p className="new-year-title">2027</p>
        <p className="new-year-wish">
          Que venham <strong>boas viagens!</strong>
        </p>
      </div>
      <div className="new-year-schedule">
        <p>Horários das duas lojas</p>
        <dl className="new-year-hours">
          {!storesClosed && (
            <div>
              <dt>
                {showSaturdayHours ? (
                  <time dateTime="2026-12-26">Hoje, 26/12</time>
                ) : (
                  <time dateTime="2026-12-30">Quarta, 30/12</time>
                )}
              </dt>
              <dd>{showSaturdayHours ? "9h às 16h30" : "9h às 18h"}</dd>
            </div>
          )}
          <div>
            <dt>
              <ClosedDates />
            </dt>
            <dd>Lojas fechadas</dd>
          </div>
          <div>
            <dt>
              <time dateTime="2027-01-04">Segunda, 04/01</time>
            </dt>
            <dd>{storesClosed ? "Voltamos às 9h" : "9h às 18h"}</dd>
          </div>
        </dl>
      </div>
    </aside>
  );
}

export function NewYearHoursNote() {
  const { active, storesClosed } = useNewYearCampaign();
  if (!active) return null;

  return (
    <>
      <p className="mb-2 text-sm font-semibold text-[#294b70]">
        As duas lojas {storesClosed ? "estão" : "estarão"} fechadas de{" "}
        <ClosedDates />. Voltamos na segunda, 04/01, às 9h.
      </p>
      <p className="text-sm font-bold">Horários habituais</p>
    </>
  );
}
