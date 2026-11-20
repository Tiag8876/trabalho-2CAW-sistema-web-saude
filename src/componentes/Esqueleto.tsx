// Skeleton: blocos cinza com brilho lento que ocupam o lugar do conteúdo enquanto ele carrega.
// O leitor de tela não lê os blocos (aria-hidden); quem avisa "carregando" é o componente Carregando.
export function Esqueleto({ linhas = 3 }: { linhas?: number }) {
  return (
    <div aria-hidden="true" className="space-y-3">
      <div className="skeleton h-5 w-2/3 rounded-campo" />
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className="skeleton h-4 rounded-campo" style={{ width: `${Math.max(35, 92 - i * 13)}%` }} />
      ))}
    </div>
  );
}
