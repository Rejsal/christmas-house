import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";

class App {
  _threejs = null;
  _scene = null;
  _camera = null;
  _controls = null;
  _clock = new THREE.Clock();
  _canvas = null;
  _textureLoader = new THREE.TextureLoader();
  _loadingManager = new THREE.LoadingManager();
  _snow = null;
  _snowVelocities = null;
  _snowCount = 5000;
  _star1Material = null;
  _star2Material = null;
  _fireMaterial = null;
  _fireLight = null;

  constructor() {
    this._SetupLoadingManager();
    this._Initialize();
  }

  _SetupLoadingManager() {
    this._loadingManager.onLoad = () => {
      const loadingScreen = document.getElementById("loading-screen");
      if (loadingScreen) {
        loadingScreen.classList.add("fade-out");
        setTimeout(() => {
          loadingScreen.style.display = "none";
        }, 500);
      }
    };

    this._textureLoader = new THREE.TextureLoader(this._loadingManager);
  }

  generateStarShader(color) {
    // Custom Shader for Star with HIGH GLOW
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        baseColor: { value: color },
        emissionColor: { value: new THREE.Color(0xff2200) },
        emissionStrength: { value: 30.0 },
      },
      vertexShader: `
                varying vec2 vUv; 
                void main() { 
                    vUv = uv; 
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); 
                }
              `,
      fragmentShader: `
                uniform float uTime; 
                uniform vec3 baseColor; 
                uniform vec3 emissionColor; 
                uniform float emissionStrength;
                varying vec2 vUv;
                
                void main() {
                  // Calculate center glow
                  float dist = distance(vUv, vec2(0.5));
                  // Sharper exponential curve for core hotness
                  float glow = pow(1.0 - dist, 3.0);
                  
                  vec3 color = mix(baseColor, emissionColor, glow);
                  
                  // Add the emission strength
                  gl_FragColor = vec4(color * (1.0 + glow * emissionStrength), 1.0);
                }
              `,
    });
  }

  createFloor() {
    const floorAlphaTexture = this._textureLoader.load("textures/alpha.webp");
    const floorColorTexture = this._textureLoader.load(
      "textures/snow/snow_02_diff_1k.jpg"
    );
    const floorARMTexture = this._textureLoader.load(
      "textures/snow/snow_02_arm_1k.jpg"
    );
    const floorNormalTexture = this._textureLoader.load(
      "textures/snow/snow_02_nor_gl_1k.jpg"
    );
    const floorDisplacementTexture = this._textureLoader.load(
      "textures/snow/snow_02_disp_1k.jpg"
    );

    floorColorTexture.colorSpace = THREE.SRGBColorSpace;

    floorColorTexture.repeat.set(8, 8);
    floorARMTexture.repeat.set(8, 8);
    floorNormalTexture.repeat.set(8, 8);
    floorDisplacementTexture.repeat.set(8, 8);

    floorColorTexture.wrapS = THREE.RepeatWrapping;
    floorARMTexture.wrapS = THREE.RepeatWrapping;
    floorNormalTexture.wrapS = THREE.RepeatWrapping;
    floorDisplacementTexture.wrapS = THREE.RepeatWrapping;

    floorColorTexture.wrapT = THREE.RepeatWrapping;
    floorARMTexture.wrapT = THREE.RepeatWrapping;
    floorNormalTexture.wrapT = THREE.RepeatWrapping;
    floorDisplacementTexture.wrapT = THREE.RepeatWrapping;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 20, 100, 100),
      new THREE.MeshStandardMaterial({
        alphaMap: floorAlphaTexture,
        map: floorColorTexture,
        aoMap: floorARMTexture,
        roughnessMap: floorARMTexture,
        metalnessMap: floorARMTexture,
        normalMap: floorNormalTexture,
        displacementMap: floorDisplacementTexture,
        displacementScale: 0.3,
        displacementBias: -0.2,
      })
    );
    floor.rotation.x = -Math.PI * 0.5;
    floor.position.y = -0.48;
    return floor;
  }

  _Initialize() {
    this._canvas = document.querySelector(".webgl");
    this._threejs = new THREE.WebGLRenderer({
      canvas: this._canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this._threejs.setSize(window.innerWidth, window.innerHeight);
    this._threejs.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this._threejs.shadowMap.enabled = true;
    this._threejs.shadowMap.type = THREE.PCFSoftShadowMap;

    this._scene = new THREE.Scene();

    this._camera = new THREE.PerspectiveCamera(
      25,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    this._camera.position.x = 4;
    this._camera.position.y = 1;
    this._camera.position.z = 4;
    this._scene.add(this._camera);

    this._controls = new OrbitControls(this._camera, this._canvas);
    this._controls.enableDamping = true;
    this._controls.target.set(0, 0, 0);
    this._controls.maxPolarAngle = Math.PI / 2 - 0.1;

    const floor = this.createFloor();
    floor.receiveShadow = true;
    this._scene.add(floor);

    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(
      "https://www.gstatic.com/draco/versioned/decoders/1.5.6/"
    );

    const loader = new GLTFLoader(this._loadingManager);
    loader.setDRACOLoader(dracoLoader);
    loader.load(
      "/room.glb",
      (gltf) => {
        gltf.scene.scale.set(0.25, 0.25, 0.25);
        gltf.scene.position.set(0, -0.5, 0);
        gltf.scene.rotation.y = -Math.PI * 0.02;

        this._scene.add(gltf.scene);

        // Find star and apply custom shader
        const star = gltf.scene.getObjectByName("Star");
        const star2 = gltf.scene.getObjectByName("Star2");
        if (star && star2) {
          const star1Material = this.generateStarShader(
            new THREE.Color(0xff0000)
          );
          const star2Material = this.generateStarShader(
            new THREE.Color(0xffdd66)
          );
          this._star1Material = star1Material;
          this._star2Material = star2Material;

          star.material = star1Material;
          star2.material = star2Material;

          const starLight = new THREE.PointLight(0xff0000, 2, 5);
          starLight.position.copy(star.position);
          starLight.position.x += 2;
          starLight.castShadow = true;
          starLight.shadow.mapSize.width = 512;
          starLight.shadow.mapSize.height = 512;
          starLight.shadow.camera.near = 0.1;
          starLight.shadow.camera.far = 10;
          gltf.scene.add(starLight);

          const starLight2 = new THREE.PointLight(0xffdd66, 2, 5);
          starLight2.position.copy(star2.position);
          starLight2.castShadow = true;
          starLight2.shadow.mapSize.width = 512;
          starLight2.shadow.mapSize.height = 512;
          starLight2.shadow.camera.near = 0.1;
          starLight2.shadow.camera.far = 10;
          gltf.scene.add(starLight2);
        }

        const hearth = gltf.scene.getObjectByName("Hearth");
        if (hearth) {
          const fireMaterial = new THREE.ShaderMaterial({
            uniforms: {
              uTime: { value: 0 },
            },
            vertexShader: `
               varying vec2 vUv;
               void main() {
                 vUv = uv;
                 gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
               }
             `,
            fragmentShader: `
               uniform float uTime;
               varying vec2 vUv;
               
               float random(vec2 st) {
                 return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
               }
               
               float noise(vec2 st) {
                 vec2 i = floor(st);
                 vec2 f = fract(st);
                 float a = random(i);
                 float b = random(i + vec2(1.0, 0.0));
                 float c = random(i + vec2(0.0, 1.0));
                 float d = random(i + vec2(1.0, 1.0));
                 vec2 u = f * f * (3.0 - 2.0 * f);
                 return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
               }
               
               void main() {
                 vec2 fireUv = vUv;
                 fireUv.y -= uTime * 0.5;
                 float n1 = noise(fireUv * 3.0);
                 float n2 = noise(fireUv * 6.0 + uTime);
                 float n3 = noise(fireUv * 12.0 - uTime * 1.5);
                 float firePattern = n1 * 0.5 + n2 * 0.3 + n3 * 0.2;
                 float heightFade = 1.0 - vUv.y;
                 firePattern *= heightFade;
                 
                 vec3 darkRed = vec3(0.5, 0.0, 0.0);
                 vec3 brightOrange = vec3(1.0, 0.3, 0.0);
                 vec3 yellow = vec3(1.0, 0.8, 0.2);
                 
                 vec3 fireColor;
                 if (firePattern < 0.3) {
                   fireColor = mix(darkRed, brightOrange, firePattern / 0.3);
                 } else {
                   fireColor = mix(brightOrange, yellow, (firePattern - 0.3) / 0.7);
                 }
                 
                 float flicker = 0.9 + 0.1 * sin(uTime * 10.0 + vUv.x * 20.0);
                 fireColor *= flicker;
                 float alpha = smoothstep(0.1, 0.5, firePattern);
                 
                 gl_FragColor = vec4(fireColor, alpha);
               }
             `,
            transparent: true,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
          });

          const fireGeometry = new THREE.SphereGeometry(0.3, 16, 16);
          const fire = new THREE.Mesh(fireGeometry, fireMaterial);

          fire.position.copy(hearth.position);
          fire.position.y += 1.0;
          fire.position.x -= 0.2;
          fire.scale.set(1.5, 1.5, 1.5);

          gltf.scene.add(fire);
          this._fireMaterial = fireMaterial;

          // Add fire light
          this._fireLight = new THREE.PointLight(0xff6600, 5, 10);
          this._fireLight.position.copy(hearth.position);
          this._fireLight.position.y += 1.2;
          this._fireLight.position.x -= 0.2;
          this._fireLight.castShadow = true;
          this._fireLight.shadow.mapSize.width = 256;
          this._fireLight.shadow.mapSize.height = 256;
          gltf.scene.add(this._fireLight);
        }

        gltf.scene.traverse((child) => {
          child.receiveShadow = true;
        });
      },
      undefined,
      (error) => {
        console.error("An error happened while loading the model:", error);
      }
    );

    // Snow particles
    const snowGeometry = new THREE.BufferGeometry();
    const snowPositions = new Float32Array(this._snowCount * 3);
    this._snowVelocities = new Float32Array(this._snowCount);

    for (let i = 0; i < this._snowCount; i++) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 40;
      snowPositions[i * 3 + 1] = Math.random() * 20;
      snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 40;

      this._snowVelocities[i] = 0.5 + Math.random() * 0.5;
    }

    snowGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(snowPositions, 3)
    );

    const snowMaterial = new THREE.PointsMaterial({
      color: "#ffffff",
      size: 0.1,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });

    this._snow = new THREE.Points(snowGeometry, snowMaterial);
    this._scene.add(this._snow);

    window.addEventListener("resize", () => {
      this._OnWindowResize();
    });

    this._RAF();
  }

  _OnWindowResize() {
    this._camera.aspect = window.innerWidth / window.innerHeight;
    this._camera.updateProjectionMatrix();
    this._threejs.setSize(window.innerWidth, window.innerHeight);
  }

  _RAF() {
    requestAnimationFrame(() => {
      const deltaTime = this._clock.getDelta();
      this._controls.update(deltaTime);

      if (this._star1Material) {
        this._star1Material.uniforms.uTime.value += deltaTime;
      }

      if (this._star2Material) {
        this._star2Material.uniforms.uTime.value += deltaTime;
      }

      if (this._fireMaterial) {
        this._fireMaterial.uniforms.uTime.value += deltaTime;
      }

      if (this._fireLight && this._fireMaterial) {
        const time = this._fireMaterial.uniforms.uTime.value;
        const flicker = 1.0 + 0.13 * Math.sin(time * 3.0);
        this._fireLight.intensity = 30 * flicker;
      }
      this._scene.fog = new THREE.FogExp2(0x000000, 0.2);

      if (this._snow) {
        const positions = this._snow.geometry.attributes.position.array;
        for (let i = 0; i < this._snowCount; i++) {
          positions[i * 3 + 1] -= this._snowVelocities[i] * 0.05;

          if (positions[i * 3 + 1] < 0) {
            positions[i * 3 + 1] = 20;
          }
        }
        this._snow.geometry.attributes.position.needsUpdate = true;
      }

      this._RAF();
    });

    this._threejs.render(this._scene, this._camera);
  }
}

let _app = null;

window.addEventListener("DOMContentLoaded", () => {
  _app = new App();
});
