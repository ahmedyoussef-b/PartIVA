import { PcbRequestForm } from '@/components/forms/pcb-request-form';

export default function CreerPcbPage() {
  return (
    <div className="container mx-auto px-4 py-10 sm:px-6 lg:px-8">
      <PcbRequestForm mode="client" />
    </div>
  );
}
