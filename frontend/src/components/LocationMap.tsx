import { useI18n } from "../i18n/LanguageProvider";
import { copy, mapsEmbedSrc, mapsExternalHref, propertyProfile } from "../lib/properties";

export function LocationMap({ reference }: { reference: string }) {
  const { t, locale } = useI18n();
  const profile = propertyProfile(reference);
  return (
    <section className="card location-card">
      <header className="card-head">
        <h2>{t("detail.location")}</h2>
      </header>
      <div className="address-row">
        <p>{profile.street}</p>
        <a href={mapsExternalHref(profile.mapsQuery)} target="_blank" rel="noreferrer">
          {t("map.open")}
        </a>
      </div>
      <div className="map-frame">
        <iframe
          title={t("map.title")}
          src={mapsEmbedSrc(profile.mapsQuery)}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          data-testid="location-map"
        />
      </div>
      <p className="muted">{t("detail.locationNote")}</p>
      <a className="listing-link" href={profile.listingUrl} target="_blank" rel="noreferrer">
        {t("plan.listing")}
      </a>
      <p className="muted">{copy(locale, profile.delivery)}</p>
    </section>
  );
}
