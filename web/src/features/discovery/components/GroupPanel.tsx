import { useQuery } from "@tanstack/react-query"
import { Factory, History, Layers3, ShoppingBag } from "lucide-react"
import { discoveryApi } from "../api/discoveryApi"
import { BackLink, GroupList, Paging, ProductList } from "./CatalogParts"
export default function GroupPanel({
  id,
  page,
  onPage,
  onBack,
  onGroup,
  onProduct,
}: {
  id: string
  page: number
  onPage: (n: number) => void
  onBack: () => void
  onGroup: (id: string) => void
  onProduct: (id: string) => void
}) {
  const query = useQuery({
    queryKey: ["discovery", "group", id, page],
    queryFn: ({ signal }) => discoveryApi.group(id, page, signal),
    staleTime: 30000,
  })
  if (query.isPending)
    return <p className="explore-loading">Đang tải câu chuyện đặc sản…</p>
  if (query.error)
    return (
      <div className="explore-empty" role="alert">
        {query.error.message}
        <button onClick={() => void query.refetch()}>Thử lại</button>
      </div>
    )
  const data = query.data!
  const paragraphs = (text: string) =>
    text
      .split(/\n\n+/)
      .filter(Boolean)
      .map((p, i) => <p key={i}>{p}</p>)
  return (
    <article className="specialty-panel">
      <BackLink onClick={onBack} />
      <div className="specialty-hero">
        <span>ĐÀ NẴNG · GIÁ TRỊ ĐỊA PHƯƠNG</span>
        <h1>{data.group.name}</h1>
        <p>
          {data.group.introduction ||
            "Khám phá sản phẩm và những cơ sở làm nên đặc sản địa phương."}
        </p>
        <div>
          <span>
            <ShoppingBag size={14} />
            {data.products.total} sản phẩm
          </span>
          <span>
            <Factory size={14} />
            {data.group.producerCount} nhà sản xuất
          </span>
        </div>
      </div>
      {data.history && (
        <section className="specialty-story">
          <h2>
            <History size={18} />
            Câu chuyện và lịch sử
          </h2>
          {paragraphs(data.history)}
        </section>
      )}
      {data.productionProcess && (
        <section className="specialty-process">
          <h2>
            <Layers3 size={18} />
            Hành trình tạo nên sản phẩm
          </h2>
          {paragraphs(data.productionProcess)}
        </section>
      )}
      {!!data.children.length && (
        <section>
          <h2>Các nhóm sản phẩm</h2>
          <GroupList items={data.children} onSelect={onGroup} />
        </section>
      )}
      <section>
        <h2>Sản phẩm và nhà sản xuất</h2>
        <ProductList items={data.products.items} onSelect={onProduct} />
        {!data.products.items.length && (
          <p className="explore-empty">
            Chưa có sản phẩm được xuất bản trong nhóm này.
          </p>
        )}
        <Paging
          page={page}
          size={12}
          total={data.products.total}
          onPage={onPage}
        />
      </section>
    </article>
  )
}
