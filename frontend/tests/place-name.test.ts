import {expect,it} from "vitest";
import {placeName} from "../src/app/place-name";
import places from "../src/app/india-places.json";
import cities from "../src/app/cities.json";

it("uses the curated English and Telugu labels at every portal city",()=>{
  for (const city of cities) {
    expect(placeName(city,false,places)).toBe(city.en);
    expect(placeName(city,true,places)).toBe(city.te);
  }
});
it("matches places beyond the selector without guessing from a distant hub",()=>{
  expect(placeName({lat:16.431,lon:80.568},false,places)).toBe("Mangalagiri");
  expect(placeName({lat:16.431,lon:80.568},true,places)).toBe("మంగళగిరి");
  expect(placeName({lat:17.384,lon:78.456},false,places)).toBe("Hyderabad");
  expect(placeName({lat:16.51,lon:80.65,accuracy:9000},false,places)).toBe("Near Vijayawada");
  expect(placeName({lat:13,lon:85},false,places)).toBe("13.000° N, 85.000° E");
});
