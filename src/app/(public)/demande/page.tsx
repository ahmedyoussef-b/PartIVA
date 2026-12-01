import { PcbRequestForm } from '@/components/forms/pcb-request-form';

export const metadata = {
  title: 'Déposer un cahier des charges PCB — PartIVA PCB Studio',
  description:
    'Décrivez votre carte électronique et nos ingénieurs vous transmettent un devis de fabrication.',
};

export default function DemandePcbPage() {
  return (
    <div className="container mx-auto px-4 py-12 sm:px-6 lg:px-8">
      <PcbRequestForm mode="public" />
    </div>
  );
}
