import { Container } from '@/components/ui/container';
import { SkeletonCard, SkeletonPageHeader } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <>
      <Container>
        <SkeletonPageHeader actions={0} />
      </Container>
      {[0, 1, 2].map((i) => (
        <Container key={i}>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-stretch">
            <SkeletonCard className="lg:w-[282px] lg:shrink-0" bodyHeight="h-56" />
            <SkeletonCard className="flex-1" bodyHeight="h-56" />
          </div>
        </Container>
      ))}
    </>
  );
}
