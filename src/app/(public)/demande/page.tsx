import { PcbRequestForm } from '@/components/forms/pcb-request-form';

export const metadata = {
  title: 'Déposer un cahier des charges PCB — PartIVA PCB Studio',
  description:
    'Décrivez votre carte électronique et nos ingénieurs vous transmettent un devis de fabrication.',
};

export default function DemandePcbPage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-blueprint [mask-image:linear-gradient(to_bottom,black,transparent_60%)] opacity-35" />
      <div className="relative container py-10 sm:py-14">
        <PcbRequestForm mode="public" />
      </div>
    </div>
  );
}
