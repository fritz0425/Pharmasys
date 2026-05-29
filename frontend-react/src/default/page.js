import ProductTable from "../app/main/homepage/components1/data-table/datatable";
import data from "./data.json";



export default function ProductData() {
  return (
    <>
      <ProductTable items={data} />
    </>
  );
}