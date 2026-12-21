// Stable Cyprus-specific category GUIDs (UUIDv5); not upstream legacy category IDs.
const TAX_CODE_TEMPLATES = [
  {
    "Name": "EU Goods Purchase",
    "TaxRate": 2,
    "Rate": 19,
    "Type": 0,
    "ReverseCharged": true,
    "ReportingCategory": "1a2fde16-e074-5bb0-b9be-f0163826c871",
    "TaxAmountReportingCategory": "451fa95e-db5b-5af8-8e96-0ff2216ff6e4",
    "TaxAmountReversedReportingCategory": "3d50459d-fe6b-5ab2-9bfa-7214d3aeb3db"
  },
  {
    "Name": "EU Goods Sales",
    "TaxRate": 0,
    "Rate": 0,
    "Type": 0,
    "ReverseCharged": false,
    "ReportingCategory": "4a3dfd4b-e155-5317-af5a-677582e7f415"
  },
  {
    "Name": "EU Services Purchase",
    "TaxRate": 2,
    "Rate": 19,
    "Type": 0,
    "ReverseCharged": true,
    "ReportingCategory": "cf480fde-e0b1-5f0f-a8fa-1e88b0ad895a",
    "TaxAmountReportingCategory": "b9ee8e92-d385-50a3-8498-ffd15d54345f",
    "TaxAmountReversedReportingCategory": "c62414e3-da7e-5058-b124-101a0216ed93"
  },
  {
    "Name": "EU Services Sales",
    "TaxRate": 0,
    "Rate": 0,
    "Type": 0,
    "ReverseCharged": false,
    "ReportingCategory": "93da394f-2ae7-57ae-b9de-95ecb14f16df"
  },
  {
    "Name": "OUT-SCOPE-0%",
    "TaxRate": 0,
    "Rate": 0,
    "Type": 0,
    "ReverseCharged": false,
    "ReportingCategory": "ce5b898a-0938-56cb-b170-296f216f3063"
  },
  {
    "Name": "VAT 0%",
    "TaxRate": 0,
    "Rate": 0,
    "Type": 0,
    "ReverseCharged": false,
    "ReportingCategory": "01dbc1f1-347a-564d-8f36-8620923ac8e1"
  },
  {
    "Name": "VAT 19%",
    "TaxRate": 2,
    "Rate": 19,
    "Type": 0,
    "ReverseCharged": false,
    "ReportingCategory": "8e80287e-35f9-5798-acec-eeff59c65733",
    "TaxAmountReportingCategory": "a0c0fadc-4ad6-5c1c-aea6-e05145eebf41"
  },
  {
    "Name": "VAT 5%",
    "TaxRate": 2,
    "Rate": 5,
    "Type": 0,
    "ReverseCharged": false,
    "ReportingCategory": "7a913eec-86f9-5ba7-9b81-71831e653da2",
    "TaxAmountReportingCategory": "9b386c7f-3c14-51ed-b46a-a7d7caef9fd9"
  },
  {
    "Name": "VAT 9%",
    "TaxRate": 2,
    "Rate": 9,
    "Type": 0,
    "ReverseCharged": false,
    "ReportingCategory": "1b26366d-f222-523e-9fe6-a324e3d2d44e",
    "TaxAmountReportingCategory": "7df9f090-3b34-574e-8ba9-f0ebd491793c"
  }
];
if(typeof module!=="undefined") module.exports=TAX_CODE_TEMPLATES;
