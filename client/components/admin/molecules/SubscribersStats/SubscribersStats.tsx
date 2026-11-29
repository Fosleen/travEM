import type { NewsletterSignupSource } from "@/utils/subscribers";
import SubscribersStatItem from "../../atoms/SubscribersStatItem";
import "./SubscribersStats.scss";

type SignupSource = NewsletterSignupSource | "unknown";

const sources: { key: SignupSource; label: string; color: string }[] = [
  { key: "footer", label: "Footer", color: "#5b58ca" },
  { key: "popup", label: "Pop-up", color: "#148078" },
  { key: "article_banner", label: "Banner u članku", color: "#d67928" },
  { key: "flight_page", label: "Stranice avionskih karata", color: "#bf4d78" },
  { key: "unknown", label: "Nepoznat izvor", color: "#8792a2" },
];

const formatPercent = new Intl.NumberFormat("hr-HR", {
  style: "percent",
  maximumFractionDigits: 1,
});

type SubscriberStatsData = {
  subscribers30days: number;
  subscribers7days: number;
  subscribers3days: number;
  subscribers24hours: number;
  signupSources30days?: Record<SignupSource, number>;
};

export function NewSubscribersSummary({
  data,
}: {
  data: SubscriberStatsData | null | undefined;
}) {
  return (
    <div className="new-subscribers-container">
      <SubscribersStatItem
        data={data?.subscribers30days}
        text="Novih pretplatnika u posljednjih 30 dana:"
      />
      <SubscribersStatItem
        data={data?.subscribers7days}
        text="Novih pretplatnika u posljednjih 7 dana:"
      />
      <SubscribersStatItem
        data={data?.subscribers3days}
        text="Novih pretplatnika u posljednja 3 dana:"
      />
      <SubscribersStatItem
        data={data?.subscribers24hours}
        text="Novih pretplatnika u posljednja 24 sata:"
      />
    </div>
  );
}

const SubscribersStats = ({
  data,
}: {
  data: SubscriberStatsData | null | undefined;
}) => {
  if (data === undefined) return <p>Učitavanje statistike prijava…</p>;
  if (data === null) return <p>Statistika prijava trenutačno nije dostupna.</p>;

  const counts = data.signupSources30days;
  const total = data.subscribers30days;
  let cumulativeCount = 0;
  const slices =
    counts && total > 0
      ? sources
          .filter(({ key }) => counts[key] > 0)
          .map(({ key, color }) => {
            const start = cumulativeCount / total;
            cumulativeCount += counts[key];
            const end = cumulativeCount / total;
            return `${color} ${start}turn ${end}turn`;
          })
      : [];

  return (
    counts && (
      <section className="subscriber-sources">
        <h2>Izvori prijava u zadnjih 30 dana</h2>
        {total === 0 ? (
          <p>U tom razdoblju nema novih prijava.</p>
        ) : (
          <div className="subscriber-sources-layout">
            <div
              className="subscriber-sources-pie"
              style={{
                backgroundImage: `conic-gradient(${slices.join(", ")})`,
              }}
              aria-hidden="true"
            />
            <table>
              <thead>
                <tr>
                  <th scope="col">Izvor</th>
                  <th scope="col">Prijave</th>
                  <th scope="col">Udio</th>
                </tr>
              </thead>
              <tbody>
                {sources.map(({ key, label, color }) => (
                  <tr key={key}>
                    <th scope="row">
                      <span
                        className="subscriber-sources-color"
                        style={{ backgroundColor: color }}
                        aria-hidden="true"
                      />
                      {label}
                    </th>
                    <td>{counts[key]}</td>
                    <td>{formatPercent.format(counts[key] / total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )
  );
};

export default SubscribersStats;
