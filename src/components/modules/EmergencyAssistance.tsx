import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Hospital,
  MapPin,
  Navigation,
  PhoneCall,
  RefreshCw,
} from 'lucide-react';
import type { AppRoute, EmergencyRegion, UserProfile } from '../../types/health';
import { fetchNearbyHospitals, type NearbyFacility } from '../../utils/api';
import { getEmergencyDirectory } from '../../utils/emergency';

function getFirstResponseGuides(primaryNumber: string) {
  return [
    {
      id: 'chest',
      title: 'Sudden Chest Pain or Pressure',
      steps: [
        `Call ${primaryNumber} immediately—do not drive yourself.`,
        'Sit upright, rest calmly, and loosen tight collar clothing.',
        'If unresponsive and not breathing normally, begin hands-only CPR (100–120/min).',
      ],
    },
    {
      id: 'stroke',
      title: 'Suspected Stroke (FAST Check)',
      steps: [
        'Face: Check if one side droops when smiling.',
        'Arms: Check if one arm drifts downward when raised.',
        'Speech: Listen for slurred or unclear words.',
        `Time: Call ${primaryNumber} immediately and note symptom onset time.`,
      ],
    },
    {
      id: 'bleeding',
      title: 'Severe Bleeding',
      steps: [
        'Apply firm, continuous direct pressure with a clean cloth or sterile gauze.',
        'Add clean layers on top without removing the first soaked cloth.',
        'Keep the person lying flat and warm until emergency responders arrive.',
      ],
    },
    {
      id: 'choking',
      title: 'Severe Choking',
      steps: [
        `Call ${primaryNumber} immediately if the airway stays blocked.`,
        'Deliver up to 5 firm back blows followed by 5 abdominal thrusts if trained.',
        'If unconscious, lower safely to the floor and start CPR.',
      ],
    },
  ];
}

export function EmergencyAssistance({
  user,
  onNavigate,
}: {
  user: UserProfile;
  onNavigate?: (route: AppRoute) => void;
}) {
  const [region, setRegion] = useState<EmergencyRegion>(user.emergencyRegion || 'IN');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [facilities, setFacilities] = useState<NearbyFacility[]>([]);
  const [facilityError, setFacilityError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [manualQuery, setManualQuery] = useState('');
  const [openGuideId, setOpenGuideId] = useState<string>('chest');

  useEffect(() => {
    if (user.emergencyRegion) {
      setRegion(user.emergencyRegion);
    }
  }, [user.emergencyRegion]);

  const dir = getEmergencyDirectory(region);
  const firstResponseGuides = getFirstResponseGuides(dir.primaryNumber);

  const handleShareLocation = () => {
    setLocError(null);
    setFacilityError(null);

    if (!navigator.geolocation) {
      setLocError('Browser geolocation is unavailable on this device. Use the map search below.');
      return;
    }

    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const nextCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(nextCoords);
        setHasSearched(true);
        try {
          const data = await fetchNearbyHospitals(nextCoords.lat, nextCoords.lng);
          setFacilities(data.facilities);
          if (data.facilities.length === 0) {
            setFacilityError('No OpenStreetMap hospitals returned within 8 km. Open Google Maps below.');
          }
        } catch (err) {
          setFacilityError(
            err instanceof Error
              ? err.message
              : 'Unable to load nearby hospitals. Use direct Emergency Call or Google Maps.',
          );
        } finally {
          setLocLoading(false);
        }
      },
      (err) => {
        setLocLoading(false);
        setLocError(
          err.code === 1
            ? 'Location access was declined. Call emergency dispatch or search by city below.'
            : 'Unable to determine your location. Please try again or search by city below.',
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const mapSearchHref = coords
    ? `https://www.google.com/maps/search/emergency+hospital/@${coords.lat},${coords.lng},14z`
    : manualQuery.trim()
      ? `https://www.google.com/maps/search/${encodeURIComponent(`emergency hospital near ${manualQuery.trim()}`)}`
      : 'https://www.google.com/maps/search/emergency+hospital+near+me';

  return (
    <div className="w-full space-y-6">
      {/* Immediate Emergency Hero Card */}
      <section className="relative overflow-hidden rounded-3xl border-2 border-[#C6A04A] bg-gradient-to-br from-[#741F36] to-[#591527] text-white p-6 sm:p-8 shadow-md">
        <div
          className="pointer-events-none absolute inset-2.5 rounded-2xl border border-[#C6A04A]/35"
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#C6A04A]">
              <AlertOctagon className="h-5 w-5" />
              Immediate Emergency Access · Zero Delay
            </div>
            <h1 className="hc-title-page text-white">
              Need Urgent Medical Help Now?
            </h1>
            <p className="text-[16px] sm:text-[17px] text-[#F5EEDC]/95 leading-[1.6]">
              Call emergency dispatch directly for life-threatening symptoms or locate the nearest hospital.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
            <a
              href={`tel:${dir.primaryNumber}`}
              className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-white px-6 py-3.5 text-[17px] sm:text-[18px] font-extrabold text-[#741F36] shadow-md hover:bg-[#F5EEDC] transition-colors whitespace-nowrap"
            >
              <PhoneCall className="h-5 w-5" />
              Call {dir.primaryNumber} ({dir.country})
            </a>
            {region === 'IN' && (
              <a
                href="tel:108"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#C6A04A]/70 bg-[#591527]/75 px-5 py-2.5 text-[16px] font-semibold text-white hover:bg-[#591527] transition-colors whitespace-nowrap"
              >
                Ambulance Direct: 108 / 102
              </a>
            )}
            <a
              href={`tel:${dir.mentalHealthNumber}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#C6A04A]/55 bg-[#591527]/55 px-5 py-2.5 text-[16px] font-semibold text-[#F5EEDC] hover:bg-[#591527] transition-colors whitespace-nowrap"
            >
              Mental Health: {dir.mentalHealthLabel}
            </a>
          </div>
        </div>

        {/* Region Selector */}
        <div className="relative z-10 mt-6 pt-5 border-t border-[#C6A04A]/40 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[15px] font-medium text-[#F5EEDC]">Region:</span>
            {(['IN', 'US', 'UK', 'EU'] as const).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={region === code}
                onClick={() => setRegion(code)}
                className={`rounded-lg px-3.5 py-1.5 text-[15px] font-semibold transition-colors ${
                  region === code ? 'bg-white text-[#741F36]' : 'bg-[#591527]/75 text-[#F5EEDC] hover:bg-[#591527]'
                }`}
              >
                {code === 'IN' ? 'India (112)' : code === 'US' ? 'US/CA (911)' : code === 'UK' ? 'UK (999)' : 'EU (112)'}
              </button>
            ))}
          </div>

          <p className="text-[15px] text-[#F5EEDC]/95">{dir.ambulanceNote}</p>
        </div>

        {user.emergencyContactName && user.emergencyContactPhone ? (
          <div className="relative z-10 mt-4 rounded-xl bg-[#591527]/80 border border-[#C6A04A]/45 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[16px]">
            <span>
              Emergency Contact: <strong>{user.emergencyContactName}</strong> ({user.emergencyContactPhone})
            </span>
            <a
              href={`tel:${user.emergencyContactPhone.replace(/\s+/g, '')}`}
              className="font-semibold text-[#C6A04A] underline hover:text-white"
            >
              Call Contact
            </a>
          </div>
        ) : (
          onNavigate && (
            <div className="relative z-10 mt-4 rounded-xl bg-[#591527]/70 border border-[#C6A04A]/35 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[15px]">
              <span className="text-[#F5EEDC]">No personal emergency contact saved yet.</span>
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="text-[16px] font-semibold underline text-white hover:text-[#C6A04A]"
              >
                Add Contact in Profile
              </button>
            </div>
          )
        )}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Nearby Hospital Search */}
        <section id="nearby-hospitals" className="xl:col-span-7 scroll-mt-24 rounded-2xl border border-[#C6A04A]/55 bg-white p-6 space-y-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="hc-title-section flex items-center gap-2">
                <Hospital className="h-5 w-5 text-[#087A55]" />
                Nearby Hospitals &amp; Clinics
              </h2>
              <p className="hc-supporting mt-1">
                Uses your device GPS only when clicked. Confirm emergency hours by phone before travel.
              </p>
            </div>
            <button
              type="button"
              onClick={handleShareLocation}
              disabled={locLoading}
              className="hc-btn-primary"
            >
              {locLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}
              {locLoading ? 'Locating...' : 'Find Nearby Hospitals'}
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={manualQuery}
              onChange={(e) => setManualQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  const link = document.getElementById('emergency-maps-link') as HTMLAnchorElement | null;
                  link?.click();
                }
              }}
              placeholder="Or enter city / neighborhood for Google Maps search..."
              className="hc-input flex-1"
            />
            <a
              id="emergency-maps-link"
              href={mapSearchHref}
              target="_blank"
              rel="noopener noreferrer"
              className="hc-btn-cream"
            >
              <ExternalLink className="h-4 w-4 text-[#087A55]" />
              Open in Google Maps
            </a>
          </div>

          {coords && (
            <p className="text-[15px] text-[#57534E] font-mono-tabular">
              Coordinates: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
            </p>
          )}

          {locError && (
            <div role="alert" className="rounded-xl border border-[#C6A04A] bg-[#FAF6EC] px-4 py-3 text-[16px] text-[#1F2421]">
              {locError}
            </div>
          )}

          {facilityError && (
            <div className="rounded-xl border border-[#C6A04A]/45 bg-[#FAF6EC] px-4 py-3 text-[15px] text-[#57534E]">
              {facilityError}
            </div>
          )}

          {!hasSearched && !locLoading && !locError && (
            <div className="rounded-xl border border-[#C6A04A]/40 bg-[#FAF6EC] px-4 py-4 flex items-start gap-3">
              <MapPin className="h-5 w-5 text-[#087A55] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-[16px] font-semibold text-[#1F2421]">Ready when you need directions</p>
                <p className="hc-supporting">
                  Click &ldquo;Find Nearby Hospitals&rdquo; to request browser GPS and look up emergency facilities within 8 km, or enter your city above to open Google Maps directly.
                </p>
              </div>
            </div>
          )}

          {hasSearched && facilities.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 auto-rows-fr gap-4">
              {facilities.map((fac) => (
                <div
                  key={fac.id}
                  className="box-border w-full h-full min-w-0 min-h-[208px] rounded-2xl border border-[#C6A04A]/50 bg-[#FAF6EC] p-5 flex flex-col justify-between gap-4 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="hc-title-card">{fac.name}</h3>
                      <span className="font-mono-tabular text-[15px] font-bold text-[#087A55] shrink-0">
                        {fac.distanceKm} km
                      </span>
                    </div>
                    <p className="text-[15px] text-[#57534E] mt-1">
                      {fac.type}
                      {fac.emergencyUnit ? ' · Emergency Unit' : ''}
                    </p>
                    {fac.address && <p className="text-[15px] text-[#1F2421] mt-1.5">{fac.address}</p>}
                  </div>

                  <div className="mt-auto flex flex-wrap items-center gap-2 pt-3 border-t border-[#C6A04A]/30">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${fac.lat},${fac.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#087A55] px-4 py-2 text-[15px] font-semibold text-white hover:bg-[#066345]"
                    >
                      <Navigation className="h-4 w-4" />
                      Directions
                    </a>
                    {fac.phone && (
                      <a
                        href={`tel:${fac.phone.replace(/\s+/g, '')}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#C6A04A]/50 bg-white px-4 py-2 text-[15px] font-semibold text-[#1F2421] hover:bg-[#F5EEDC]"
                      >
                        <PhoneCall className="h-4 w-4 text-[#087A55]" />
                        {fac.phone}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Basic First-Response Information */}
        <section className="xl:col-span-5 rounded-2xl border border-[#C6A04A]/55 bg-white p-6 space-y-4 shadow-xs">
          <div>
            <h2 className="hc-title-section">First-Response Steps</h2>
            <p className="hc-supporting mt-1">
              General first-aid guidance while waiting for medical personnel.
            </p>
          </div>

          <div className="divide-y divide-[#C6A04A]/25 border border-[#C6A04A]/45 rounded-xl overflow-hidden">
            {firstResponseGuides.map((guide) => {
              const isOpen = openGuideId === guide.id;
              const panelId = `first-response-panel-${guide.id}`;
              return (
                <div key={guide.id} className="bg-white">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenGuideId(isOpen ? '' : guide.id)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-[#FAF6EC] transition-colors"
                  >
                    <span className="hc-title-card">{guide.title}</span>
                    {isOpen ? <ChevronUp className="h-5 w-5 text-[#087A55]" /> : <ChevronDown className="h-5 w-5 text-[#57534E]" />}
                  </button>
                  {isOpen && (
                    <div id={panelId} className="px-5 pb-4 pt-2 bg-[#FAF6EC]">
                      <ol className="list-decimal list-inside space-y-2 hc-body leading-relaxed">
                        {guide.steps.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
