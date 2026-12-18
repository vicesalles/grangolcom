import Link from 'next/link';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import { IoMdFootball } from '@react-icons/all-files/io/IoMdFootball';
import { useTranslation } from 'react-i18next';
import Footer from '../../components/Footer';
import PageHeader from '../../components/PageHeader';
import SeoHead from '../../components/SeoHead';
import TopNavbar from '../../components/TopNavbar';
import styles from '../../styles/General.module.scss'
import { getAllTeamsByLocale } from '../../lib/teams'; // Import direct data access
import { buildBreadcrumbJsonLd, getAbsoluteUrl } from '../../lib/seo';

export default function TeamsPage({ teams }) {
  const { t, ready } = useTranslation(['common', 'seo', 'teams']);
  const breadcrumbs = buildBreadcrumbJsonLd([
    { name: t('common:home'), url: getAbsoluteUrl('/') },
    { name: t('common:granGolTeams'), url: getAbsoluteUrl('/teams') },
  ]);

  if (!ready) {
    return <div>
      <SeoHead
        title={t('seo:teamsTitle')}
        description={t('seo:teamsDescription')}
        path="/teams"
        breadcrumbs={breadcrumbs}
      />
      <IoMdFootball fontSize={50} />
    </div>;
  }

  return (
    <div className={styles.container}>
    <SeoHead
      title={t('seo:teamsTitle')}
      description={t('seo:teamsDescription')}
      path="/teams"
      breadcrumbs={breadcrumbs}
    />
    <main className={styles.main}>
      <TopNavbar/>
        <PageHeader 
        title={t('granGolTeams')}
        description={t('historiaGranGolSubtitol')}/>
      <div>          
      <div className={styles.article}>       
        <h2>{t('benvingutsLligaGranGol')}</h2>
        <p>{t('textHistoriaGranGol')}</p>
        <h2>{t('equips')}</h2> 
        <ul className={styles.teamsGrid}>
          {teams.map((team) => (
            <li key={team.slug} className={styles.teamGridItem}>
              <Link
                href={`/teams/${team.slug}`}
                className={`${styles.teamCard} ${styles.teamCardUniform}`}
                style={{ backgroundColor: team.colors.tagBg, color: team.colors.tagText }}
              >
                {t(team.nameKey)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      </div>
      
    </main>
     
      <Footer />
    </div>);
}

// Static generation for all locales
export async function getStaticProps({ locale }) {
  // Directly access the data instead of fetching from API
  const teams = getAllTeamsByLocale(locale);

  return {
    props: {
      teams,  // List of teams for the current locale
      ...(await serverSideTranslations(locale, ['common', 'seo', 'teams'])),
    }   
  };
}
