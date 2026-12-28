import { useEffect } from 'react';
import { About, AboutPage } from '../components/About';
import { Benefits } from '../components/Benefits';
import { Faq } from '../components/Faq';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { Hero } from '../components/Hero';
import { Offers } from '../components/Offers';
import { Steps } from '../components/Steps';
import { LeadForm } from '../features/leads/LeadForm';
import { LeadsList } from '../features/leads/LeadsList';
import { ROUTES, navigate, scrollToHash, useScreen } from '../shared/lib/router';

export function App() {
  const screen = useScreen();

  // Прямой заход по ссылке с hash должен прокрутить к нужной секции (сценарий E).
  useEffect(() => {
    if (screen !== 'landing') return;
    const { hash } = window.location;
    if (hash) scrollToHash(hash);
  }, [screen]);

  if (screen === 'about') {
    return (
      <div className="app">
        <Header />
        <main className="app__main">
          <AboutPage onBack={() => navigate(ROUTES.landing)} />
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="app">
      <Header />
      <main className="app__main">
        <Hero />
        <Offers />
        <Steps />
        <Benefits />
        <About onOpenAbout={() => navigate(ROUTES.about)} />
        <Faq />
        <LeadForm />
        <LeadsList />
      </main>
      <Footer />
    </div>
  );
}
