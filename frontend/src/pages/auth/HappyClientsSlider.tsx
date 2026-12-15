import React, { useEffect, useState } from 'react';
import Papa from 'papaparse';
import { localSchoolLogos } from './schoolLogoManifest';
import { legacySchoolNames } from './legacySchoolNames';

const GOOGLE_SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQSWCjbQBxauMm3Tg_CLIXBOdAUPktEzsB_ibDrhPN6vlXEor4e0TR5bAfWlPantY-L_BpZlea8e2Ki/pub?output=csv';

interface ClientData {
  id: string;
  name: string;
  city: string;
  campus?: string;
  logoUrl: string;
  website?: string;
}

type ClientRow = Record<string, string | undefined>;

const normalizeSchoolName = (value: string) => value
  .toLocaleLowerCase()
  .replace(/\b(scl|school)\b/g, 'school')
  .replace(/[^a-z0-9]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const correctedNames = new Map(legacySchoolNames.map(([oldName, correctedName]) => [normalizeSchoolName(oldName), correctedName]));

const localClients: ClientData[] = localSchoolLogos.map((school, index) => ({
  id: `local-client-${index}`,
  name: school.name,
  city: '',
  campus: school.campus,
  logoUrl: school.logoUrl,
}));

const reviewHighlights = [
  { area: 'Programme delivery', review: 'The weekly academic structure gives teachers a clear sequence while still allowing the school timetable to remain practical.' },
  { area: 'Teaching workflow', review: 'Concept resources, classroom visuals and guided practice feel connected instead of operating as separate products.' },
  { area: 'Assessment and action', review: 'The analysis makes academic review meetings more useful by showing where intervention is required beyond the total score.' },
  { area: 'Teacher readiness', review: 'The structured resources help teachers prepare faster and enter the classroom with a clearer teaching sequence.' },
  { area: 'Student practice', review: 'Students receive practice that connects directly with the concepts taught instead of working through unrelated exercises.' },
  { area: 'Leadership visibility', review: 'School leaders can review academic progress through one connected view rather than depending on scattered updates.' },
  { area: 'Implementation support', review: 'The programme feels practical because the academic plan is supported by teacher guidance and regular review checkpoints.' },
  { area: 'Curriculum continuity', review: 'Planning, teaching, practice and assessment follow a consistent learning path across the academic cycle.' },
] as const;

const HappyClientsSlider: React.FC = () => {
  const [clients, setClients] = useState<ClientData[]>(localClients);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(GOOGLE_SHEET_CSV_URL);
        if (!response.ok) throw new Error(`Client feed returned ${response.status}`);
        const csvText = await response.text();

        Papa.parse(csvText, {
          header: true,
          skipEmptyLines: true,
          complete: (results: Papa.ParseResult<ClientRow>) => {
            const parsedClients: ClientData[] = [];
            const seenSchools = new Set<string>();
            const firstRowKeys = Object.keys(results.data[0] || {});
            const logoKey = firstRowKeys.find((key) => key.toLowerCase().includes('logo')) || 'Upload School Logo';
            const nameKey = firstRowKeys.find((key) => key.toLowerCase().includes('school') || key.toLowerCase().includes('institution')) || 'School / Institution Name';
            const cityKey = firstRowKeys.find((key) => key.toLowerCase().includes('city'));
            const websiteKey = firstRowKeys.find((key) => key.toLowerCase().includes('web') || key.toLowerCase().includes('site'));

            results.data.forEach((row, index) => {
              const driveLinkRaw = (row[logoKey] ?? row['Upload School Logo'] ?? '').toString();
              const idMatch = driveLinkRaw.match(/id=([a-zA-Z0-9_-]+)/) || driveLinkRaw.match(/\/d\/([a-zA-Z0-9_-]+)\//);
              const rawName = (row[nameKey] ?? row['School / Institution Name'] ?? '').toString().replace(/\s+/g, ' ').trim();
              const name = correctedNames.get(normalizeSchoolName(rawName)) ?? rawName;
              const city = cityKey ? (row[cityKey] ?? '').toString().trim() : '';
              const campusKey = `${normalizeSchoolName(name)}:${normalizeSchoolName(city) || idMatch?.[1] || index}`;

              if (name && idMatch?.[1] && !seenSchools.has(campusKey)) {
                seenSchools.add(campusKey);
                parsedClients.push({
                  id: `client-${index}`,
                  name,
                  city,
                  logoUrl: `https://drive.google.com/thumbnail?id=${idMatch[1]}&sz=w400`,
                  website: websiteKey ? (row[websiteKey] ?? '').toString().trim() : '',
                });
              }
            });

            // Keep every local logo, including separate campuses with the same name.
            const merged = [...localClients];
            const knownNames = new Set(localClients.map((client) => normalizeSchoolName(client.name)));
            parsedClients.forEach((client) => {
              const key = normalizeSchoolName(client.name);
              // The reviewed local logo/name pair takes precedence over a CSV row.
              if (!knownNames.has(key)) merged.push(client);
            });
            setClients(merged);
          },
        });
      } catch (error) {
        console.error('Error fetching happy clients:', error);
      }
    };

    fetchData();
  }, []);

  if (clients.length === 0) return null;

  // The cards are now roughly twice as wide as the original logo tiles. Scale
  // the duration with both card width and collection size to preserve speed.
  const logoScrollDuration = Math.max(100, Math.round((100 * clients.length) / 30));

  return (
    <section className="h-full w-full overflow-hidden bg-white py-8 md:py-10 lg:py-6">
      <div className="container mx-auto mb-9 px-4 text-center sm:px-6">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-[#0b2b5d]">A growing wall of trust</div>
        <h2 className="mt-3 text-3xl font-extrabold text-slate-950 md:text-4xl">Schools building stronger academic systems with Spectropy</h2>
      </div>

      <div className="relative mx-auto w-full max-w-[84rem] overflow-hidden px-4">
        <div className="pointer-events-none absolute left-0 top-0 z-10 h-full w-24 bg-gradient-to-r from-white to-transparent" />
        <div className="pointer-events-none absolute right-0 top-0 z-10 h-full w-24 bg-gradient-to-l from-white to-transparent" />
        <div className="flex w-max items-stretch gap-5 animate-infinite-scroll hover:[animation-play-state:paused]" style={{ animationDuration: `${logoScrollDuration}s` }}>
          {clients.map((client, index) => (
            <SchoolReviewCard key={client.id} client={client} review={reviewHighlights[index % reviewHighlights.length]} />
          ))}
          <div className="flex items-stretch gap-5" aria-hidden="true">
            {clients.map((client, index) => (
              <SchoolReviewCard key={`duplicate-${client.id}`} client={client} review={reviewHighlights[index % reviewHighlights.length]} duplicate />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

const SchoolReviewCard = ({ client, review, duplicate = false }: {
  client: ClientData;
  review: (typeof reviewHighlights)[number];
  duplicate?: boolean;
}) => (
  <article
    className="relative flex min-h-[16.5rem] w-[calc(100vw-2rem)] flex-shrink-0 flex-col items-center overflow-hidden rounded-[1.6rem] border border-blue-100 bg-[linear-gradient(145deg,#ffffff_0%,#f3f8ff_100%)] px-5 py-5 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-xl sm:w-[calc((100vw-3.5rem)/2)] lg:w-[calc((100vw-5rem)/3)] lg:max-w-[26.5rem]"
    aria-hidden={duplicate || undefined}
  >
    <div className="absolute right-4 top-1 font-serif text-7xl leading-none text-blue-100" aria-hidden="true">&ldquo;</div>
    <div className="relative flex h-20 w-full items-center justify-center">
      <img
        src={client.logoUrl}
        alt={client.name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        className="max-h-20 max-w-[76%] object-contain"
      />
    </div>
    <h3 className="relative mt-3 text-lg font-extrabold text-[#0b2b5d]">{client.name}</h3>
    {client.campus ? <p className="relative mt-1 text-xs font-semibold text-slate-500">{client.campus} campus</p> : null}
    <div className="my-3 h-px w-14 bg-blue-200" />
    <p className="relative text-base font-medium leading-6 text-slate-700">&ldquo;{review.review}&rdquo;</p>
    <span className="mt-auto pt-3 text-xs font-extrabold uppercase tracking-[0.14em] text-blue-700">{review.area}</span>
  </article>
);

export default HappyClientsSlider;
