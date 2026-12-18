import { useRouter } from 'next/router';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import TeamHeader from '../../components/TeamHeader';

const Model3DViewer = dynamic(() => import('../../components/Model3DViewer'), {
  ssr: false,
  loading: () => <span>3D</span>,
});
import Footer from '../../components/Footer';
import SeoHead from '../../components/SeoHead';
import TopNavbar from '../../components/TopNavbar';
import PageHeader from '../../components/PageHeader';
import generalStyles from '../../styles/General.module.scss';
import teamStyles from '../../styles/TeamPage.module.scss';
import Link from 'next/link';
import { IoMdFootball } from '@react-icons/all-files/io/IoMdFootball';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { useTranslation } from 'react-i18next';
import { getTeamBySlugAndLocale, getAllTeamsByLocale } from '../../lib/teams';
import { getStadiumImages, getPlayerModels } from '../../lib/assets.server';
import { buildBreadcrumbJsonLd, getAbsoluteUrl, getLocalizedPath } from '../../lib/seo';
const { SUPPORTED_LOCALES } = require('../../lib/i18n');

export default function TeamPage({ team, locale, stadiumImages }) {
  const router = useRouter();
  const { t, ready } = useTranslation(['common', 'seo', 'teams']);
  const teamName = team ? t(team.nameKey) : '';
  const teamUrl = getAbsoluteUrl(getLocalizedPath(`/teams/${team.slug}`, locale));
  const breadcrumbs = buildBreadcrumbJsonLd([
    { name: t('common:home'), url: getAbsoluteUrl('/') },
    { name: t('common:granGolTeams'), url: getAbsoluteUrl('/teams') },
    { name: teamName, url: teamUrl },
  ]);
  const teamJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SportsTeam',
    name: teamName,
    description: t('seo:teamDescription', { teamName }),
    url: teamUrl,
    sport: 'Football',
  };

  if (router.isFallback) {
    return <div>Loading...</div>;
  }

  if (!ready) {
    return <div>
      <SeoHead
        title={t('seo:teamTitle', { teamName })}
        description={t('seo:teamDescription', { teamName })}
        path={`/teams/${team.slug}`}
        locale={locale}
        breadcrumbs={breadcrumbs}
        jsonLd={teamJsonLd}
      />
      <IoMdFootball fontSize={50} />
    </div>;
  }

  const mainPlayers = team.players.filter((p) => p.isMainPlayer);

  return (
    <div className={generalStyles.container}>
      <SeoHead
        title={t('seo:teamTitle', { teamName })}
        description={t('seo:teamDescription', { teamName })}
        path={`/teams/${team.slug}`}
        locale={locale}
        breadcrumbs={breadcrumbs}
        jsonLd={teamJsonLd}
      />
      <main className={generalStyles.main}>
        <TopNavbar />
        <PageHeader title={t('common:granGolTeams')} description={teamName} />

        <div className={teamStyles.teamPage}>
          <TeamHeader
            name={teamName}
            scoreboard={t(team.scoreboardKey)}
            mainColor={team.colors.main}
            secondColor={team.colors.second}
            textColor={team.colors.text}
          />

          <div className={teamStyles.teamContent}>
            <section className={teamStyles.section}>
              <h2 className={teamStyles.sectionTitle}>{t('teams:aboutTeam')}</h2>
              <p>{t(team.descriptionKey)}</p>
            </section>

            {mainPlayers.length > 0 && (
              <section className={teamStyles.section}>
                <h2 className={teamStyles.sectionTitle}>{t('teams:mainPlayers')}</h2>
                <div className={teamStyles.playersGrid}>
                  {mainPlayers.map((p) => (
                    <div
                      key={p.id}
                      className={teamStyles.playerCard}
                      style={{ borderColor: team.colors.main }}
                    >
                      <div
                        className={teamStyles.playerModelPlaceholder}
                        style={{ borderColor: team.colors.main }}
                        aria-label={p.model3d ? p.name : t('teams:modelComingSoon')}
                      >
                        {p.model3d ? (
                          <Model3DViewer src={p.model3d} alt={p.name} />
                        ) : (
                          <span>3D</span>
                        )}
                      </div>
                      <div
                        className={teamStyles.playerNumber}
                        style={{ color: team.colors.main }}
                      >
                        {p.number}
                      </div>
                      <div className={teamStyles.playerName}>{p.name}</div>
                      {p.role && (
                        <div className={teamStyles.playerRole}>{t(p.roleKey)}</div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {team.rivals && team.rivals.length > 0 && (
              <section className={teamStyles.section}>
                <h2 className={teamStyles.sectionTitle}>{t('teams:rivalsSection')}</h2>
                <div className={teamStyles.rivalsTags}>
                  {team.rivals.map((rival) => (
                    <Link
                      key={rival.slug}
                      href={`/teams/${rival.slug}`}
                      className={teamStyles.rivalTag}
                      style={{ backgroundColor: rival.colors.tagBg, color: rival.colors.tagText }}
                    >
                      {t(rival.shortNameKey)}
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section className={teamStyles.section}>
              <h2 className={teamStyles.sectionTitle}>{t('teams:stadiumSection')}</h2>
              {stadiumImages.length > 0 ? (
                <div className={teamStyles.stadiumGrid}>
                  {stadiumImages.map((src) => (
                    <Image
                      key={src}
                      src={src}
                      alt={`${teamName} — ${t('teams:stadiumSection')}`}
                      width={800}
                      height={450}
                      className={teamStyles.stadiumImage}
                    />
                  ))}
                </div>
              ) : (
                <div className={teamStyles.placeholder3d}>
                  {t('teams:stadiumComingSoon')}
                </div>
              )}
            </section>

            <div className={teamStyles.backLink}>
              <Link href="/teams">← {t('teams:backToTeams')}</Link>
            </div>
          </div>
        </div>
      </main>
     
      <Footer />
    </div>
  );
}

export async function getStaticPaths() {
  let paths = [];

  SUPPORTED_LOCALES.forEach((locale) => {
    const teams = getAllTeamsByLocale(locale);
    const localePaths = teams.map((team) => ({
      params: { slug: team.slug },
      locale,
    }));
    paths = [...paths, ...localePaths];
  });

  return {
    paths,
    fallback: false,
  };
}

export async function getStaticProps({ params, locale }) {
  const baseTeam = getTeamBySlugAndLocale(params.slug, locale);

  if (!baseTeam) {
    return {
      notFound: true,
    };
  }

  const playerModels = getPlayerModels(baseTeam.slug, baseTeam.players.length);
  const team = {
    ...baseTeam,
    players: baseTeam.players.map((p, i) => ({
      ...p,
      model3d: p.model3d || playerModels[i],
    })),
  };

  return {
    props: {
      team,
      locale,
      stadiumImages: getStadiumImages(team.slug),
      ...(await serverSideTranslations(locale, ['common', 'seo', 'teams'])),
    },
  };
}
