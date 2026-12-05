import React, { useEffect, useState } from 'react';
import Papa from 'papaparse';

const GOOGLE_SHEET_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQSWCjbQBxauMm3Tg_CLIXBOdAUPktEzsB_ibDrhPN6vlXEor4e0TR5bAfWlPantY-L_BpZlea8e2Ki/pub?output=csv";

interface ClientData {
  id: string;
  name: string;
  city: string;
  logoUrl: string;
  website?: string;
}

type ClientRow = Record<string, string | undefined>;

const HappyClientsSlider: React.FC = () => {
  const [clients, setClients] = useState<ClientData[]>([]);
  const [loading, setLoading] = useState(true);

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
            const logoKey = firstRowKeys.find(k => k.toLowerCase().includes('logo')) || 'Upload School Logo';
            const nameKey = firstRowKeys.find(k => k.toLowerCase().includes('school') || k.toLowerCase().includes('institution')) || 'School / Institution Name';
            const cityKey = firstRowKeys.find(k => k.toLowerCase().includes('city'));
            const websiteKey = firstRowKeys.find(k => k.toLowerCase().includes('web') || k.toLowerCase().includes('site'));

            results.data.forEach((row, index) => {
              const driveLinkRaw = (row[logoKey] ?? row['Upload School Logo'] ?? '').toString();
              const idMatch = driveLinkRaw.match(/id=([a-zA-Z0-9_-]+)/) || driveLinkRaw.match(/\/d\/([a-zA-Z0-9_-]+)\//);
              const name = (row[nameKey] ?? row['School / Institution Name'] ?? '').toString().replace(/\s+/g, ' ').trim();
              const normalizedName = name.toLocaleLowerCase();

              if (name && idMatch?.[1] && !seenSchools.has(normalizedName)) {
                seenSchools.add(normalizedName);
                const directImageUrl = `https://drive.google.com/thumbnail?id=${idMatch[1]}&sz=w400`;

                parsedClients.push({
                  id: `client-${index}`,
                  name,
                  city: cityKey ? (row[cityKey] ?? '').toString().trim() : '',
                  logoUrl: directImageUrl,
                  website: websiteKey ? (row[websiteKey] ?? '').toString().trim() : '',
                });
              }
            });
  
            setClients(parsedClients);
            setLoading(false);
          },
        });
      } catch (error) {
        console.error("Error fetching happy clients:", error);
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  if (loading) return null; 
  if (clients.length === 0) return null;

  return (
    <section className="h-full w-full overflow-hidden bg-slate-950 py-8 md:py-10 lg:py-6">
      <div className="container mx-auto mb-9 px-4 text-center sm:px-6">
        <div className="text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">A growing wall of trust</div>
        <h2 className="mt-3 text-3xl font-extrabold text-slate-50 md:text-4xl">Schools building stronger academic systems with Spectropy</h2>
        
      </div>

      {/* Slider Container */}
      <div className="relative w-full overflow-hidden">
        <div className="pointer-events-none absolute left-0 top-0 z-10 h-full w-24 bg-gradient-to-r from-slate-950 to-transparent" />
        <div className="pointer-events-none absolute right-0 top-0 z-10 h-full w-24 bg-gradient-to-l from-slate-950 to-transparent" />

        <div className="flex w-max items-center gap-12 animate-infinite-scroll hover:[animation-play-state:paused]">
          {clients.map((client) => (
            <ClientCard key={client.id} client={client} />
          ))}
          <div className="flex items-center gap-12" aria-hidden="true">
            {clients.map((client) => (
              <ClientCard key={`duplicate-${client.id}`} client={client} duplicate />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

const ClientCard = ({ client, duplicate = false }: { client: ClientData; duplicate?: boolean }) => (
  <div 
    className="
      flex flex-col items-center justify-center 
      h-40 w-40 md:h-48 md:w-48
      bg-white rounded-xl shadow-sm border border-slate-100 
      p-4 transition-all duration-300
       hover:grayscale-0 hover:scale-105 hover:shadow-md
      flex-shrink-0
    "
    title={`${client.name} - ${client.city}`}
    aria-hidden={duplicate || undefined}
  >
    
    <img
  src={client.logoUrl}
  alt={client.name}
  loading="lazy"
  decoding="async"
  referrerPolicy="no-referrer"
  className="max-w-full max-h-24 object-contain mb-3"
/>

    <div className="text-center">
      
      <h4 className=" text-xs font-bold text-slate-800 line-clamp-1">{client.name}</h4>
      {client.city ? <p className="text-[10px] text-slate-500 uppercase">{client.city}</p> : null}
    </div>
  </div>
);

export default HappyClientsSlider;
