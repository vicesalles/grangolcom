import Link from 'next/link';
import styles from '../styles/Home.module.css';
import { FaHeart } from '@react-icons/all-files/fa/FaHeart';
import { IoMdFootball } from '@react-icons/all-files/io/IoMdFootball';
import { useTranslation } from 'react-i18next';
import { serverSideTranslations } from 'next-i18next/serverSideTranslations';
import Image from 'next/image';
import Footer from '../components/Footer';
import SeoHead from '../components/SeoHead';
import TopNavbar from '../components/TopNavbar';
import { buildBreadcrumbJsonLd, getAbsoluteUrl } from '../lib/seo';

export default function Home() {
  const { t, ready } = useTranslation(['common', 'seo']);
  const jsonLdData = {
    "@context": "https://schema.org",
    "@type": "Game",
    "name": "Gran Gol",
    "description": t('seo:homeDescription'),
    "image": "https://grangol.com/img/articles/GGxFons.jpg",
    "publisher": {
      "@type": "Organization",
      "name": "Gran Gol"
    },
    "genre": "Football Game",
    "url": "https://www.grangol.com"
  };
  const breadcrumbs = buildBreadcrumbJsonLd([
    { name: 'Home', url: getAbsoluteUrl('/') },
  ]);

  // Wait until translations are ready
  if (!ready) {
    return <div>
      <SeoHead
        title={t('seo:homeTitle')}
        description={t('seo:homeDescription')}
        path="/"
        jsonLd={jsonLdData}
        breadcrumbs={breadcrumbs}
      />
      <IoMdFootball fontSize={12} /></div>;
  }  

  return (
    <div className={styles.container}>
      <SeoHead
        title={t('seo:homeTitle')}
        description={t('seo:homeDescription')}
        path="/"
        jsonLd={jsonLdData}
        breadcrumbs={breadcrumbs}
      />
      <TopNavbar />      
      <main className={styles.main}>
        <Image
                    className={`${styles.logoPrincipal} ${styles.logoPrincipalHome}`}
                    src="/img/grangol.svg"
                    width={840}
                    height={280}
                    alt="Gran Gol"
                />
        <h1 className={`${styles.titolPrincipal} ${styles.titolPrincipalHome}`}>{t('mainTitle')}</h1>
        <div className={styles.punchlines}>
          <span>{t('homePunchline1')}</span>
          <span>{t('homePunchline2')}</span>
          <span className={styles.punchlineAccent}>{t('homePunchline3')}</span>
        </div>
        <p className={styles.tagline}>{t('homeTagline')}</p>
        <h2 className={`${styles.subtitolPrincipal} ${styles.subtitolPrincipalHome}`}>{t('mainSubtitle')}</h2>
        <div className={styles.iconesHome} aria-hidden="true">
          <FaHeart fontSize={40} color={'red'} /> <IoMdFootball fontSize={40} />
        </div>
        <a className={styles.ctaPrimary} href={t('shareNewsletter')} target='_blank' rel="noopener noreferrer">{t('joinTheClub')}</a>
      </main>
      <div className={styles.botoneraContainer}>        
        <Link className={styles.newsletter} href="/teams/">{t('common:equipsGranGol')}</Link> <Link className={styles.newsletter} href="/articles/">{t('common:devLog')}</Link> <Link className={styles.newsletter} href="/ggx/">{t('ggx:GGxEljocDeTaula')}</Link>
      </div>   
      <Footer />
    </div>
  );
}

export async function getStaticProps({ locale }) {
  return {
    props: {
      ...(await serverSideTranslations(locale, ['common', 'ggx', 'seo'])),
    },
  };
}
