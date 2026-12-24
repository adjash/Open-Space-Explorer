// Colours in the sky and sea are written as they look on screen. The picture is mixed in linear
// light, so convert them at the end.
vec3 toLinear(vec3 color) {
  return mix(color / 12.92, pow((color + .055) / 1.055, vec3(2.4)), step(.04045, color));
}
