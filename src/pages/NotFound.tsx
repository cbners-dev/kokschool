import { Link } from 'react-router-dom';
import { Icon } from '@/components/ui/Icon';

export default function NotFound() {
  return (
    <section className="flex min-h-[70vh] items-center justify-center py-20">
      <div className="container-site text-center">
        <p className="font-display text-[6rem] font-bold leading-none text-brand-gold/40 sm:text-[8rem]">404</p>
        <h1 className="heading-display -mt-4 text-3xl sm:text-4xl">Page not found</h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-slate-600">
          The page you are looking for may have moved or no longer exists. Try the homepage or explore our school.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn-primary">
            Back to homepage <Icon name="ArrowRight" className="h-4 w-4" />
          </Link>
          <Link to="/admissions" className="btn-outline">Admissions</Link>
          <Link to="/contact" className="btn-outline">Contact us</Link>
        </div>
      </div>
    </section>
  );
}
