document.addEventListener("DOMContentLoaded", () => {

    const canvas = document.getElementById("universeCanvas");

    if (canvas && typeof THREE !== "undefined") {

        const isMobile = window.innerWidth < 768;

        // =====================================
        // SCENE SETUP
        // =====================================

        const scene = new THREE.Scene();

        const camera = new THREE.PerspectiveCamera(
            55,
            window.innerWidth / window.innerHeight,
            0.1,
            100
        );

        camera.position.z = 10;

        const renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: false,
            powerPreference: "low-power"
        });

        renderer.setPixelRatio(
            isMobile ? 1 : Math.min(window.devicePixelRatio, 1.5)
        );
        renderer.setSize(window.innerWidth, window.innerHeight);

        // =====================================
        // PARTICLE SPHERE
        // =====================================

        const particleCount = isMobile ? 1800 : 7500;

        const positions = new Float32Array(particleCount * 3);
        const basePositions = new Float32Array(particleCount * 3);
        const colors = new Float32Array(particleCount * 3);
        const velocities = new Float32Array(particleCount * 3);
        const phases = new Float32Array(particleCount);

        const radius = isMobile ? 2.15 : 2.65;

        for (let i = 0; i < particleCount; i++) {

            const index = i * 3;

            const y = 1 - (i / (particleCount - 1)) * 2;
            const ringRadius = Math.sqrt(1 - y * y);
            const angle = Math.PI * (3 - Math.sqrt(5)) * i;
            const variation = 0.88 + Math.random() * 0.24;

            const x = Math.cos(angle) * ringRadius * radius * variation;
            const py = y * radius * variation;
            const z = Math.sin(angle) * ringRadius * radius * variation;

            positions[index] = x;
            positions[index + 1] = py;
            positions[index + 2] = z;

            basePositions[index] = x;
            basePositions[index + 1] = py;
            basePositions[index + 2] = z;

            phases[i] = Math.random() * Math.PI * 2;

            const shade = Math.random();

            colors[index] = 0.48 + shade * 0.42;
            colors[index + 1] = 0.32 + shade * 0.38;
            colors[index + 2] = 0.92 + shade * 0.08;
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

        const material = new THREE.PointsMaterial({
            size: isMobile ? 0.035 : 0.032,
            vertexColors: true,
            transparent: true,
            opacity: 0.9,
            sizeAttenuation: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        const particleSphere = new THREE.Points(geometry, material);

        const sphereGroup = new THREE.Group();
        sphereGroup.add(particleSphere);
        scene.add(sphereGroup);

        // =====================================
        // OUTER PARTICLE DUST
        // =====================================

        const dustCount = isMobile ? 150 : 800;
        const dustPositions = new Float32Array(dustCount * 3);

        for (let i = 0; i < dustCount; i++) {
            const index = i * 3;
            dustPositions[index] = (Math.random() - 0.5) * 15;
            dustPositions[index + 1] = (Math.random() - 0.5) * 10;
            dustPositions[index + 2] = -2 - Math.random() * 5;
        }

        const dustGeometry = new THREE.BufferGeometry();
        dustGeometry.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));

        const dust = new THREE.Points(
            dustGeometry,
            new THREE.PointsMaterial({
                color: 0x9585ff,
                size: 0.022,
                transparent: true,
                opacity: 0.55,
                depthWrite: false
            })
        );

        scene.add(dust);

        // =====================================
        // POINTER INTERACTION
        // =====================================

        const pointer = new THREE.Vector2(10, 10);
        const pointerWorld = new THREE.Vector3();
        const raycaster = new THREE.Raycaster();
        const pointerPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);

        let pointerActive = false;

        window.addEventListener("pointermove", (event) => {
            pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
            pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;

            raycaster.setFromCamera(pointer, camera);
            raycaster.ray.intersectPlane(pointerPlane, pointerWorld);

            pointerActive = true;
        });

        window.addEventListener("pointerleave", () => {
            pointerActive = false;
        });

        // =====================================
        // ANIMATION LOOP
        // =====================================

        const clock = new THREE.Clock();
        let animationFrameId = null;

        function animate() {
            animationFrameId = requestAnimationFrame(animate);

            const time = clock.getElapsedTime();

            sphereGroup.rotation.y = time * 0.16;
            sphereGroup.rotation.x = Math.sin(time * 0.22) * 0.12;
            sphereGroup.rotation.z = Math.sin(time * 0.15) * 0.08;

            const breathing = 1 + Math.sin(time * 0.8) * 0.025;
            sphereGroup.scale.setScalar(breathing);

            const localPointer = sphereGroup.worldToLocal(pointerWorld.clone());

            for (let i = 0; i < particleCount; i++) {
                const index = i * 3;

                const baseX = basePositions[index];
                const baseY = basePositions[index + 1];
                const baseZ = basePositions[index + 2];

                const wave = Math.sin(time * 1.1 + phases[i]) * 0.045;

                const targetX = baseX + (baseX / radius) * wave;
                const targetY = baseY + (baseY / radius) * wave;
                const targetZ = baseZ + (baseZ / radius) * wave;

                if (pointerActive) {
                    const dx = positions[index] - localPointer.x;
                    const dy = positions[index + 1] - localPointer.y;
                    const dz = positions[index + 2] - localPointer.z;

                    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);

                    if (distance < 1.0) {
                        const force = (1.0 - distance) * 0.045;
                        const safeDistance = Math.max(distance, 0.01);

                        velocities[index] += (dx / safeDistance) * force;
                        velocities[index + 1] += (dy / safeDistance) * force;
                        velocities[index + 2] += (dz / safeDistance) * force;
                    }
                }

                velocities[index] += (targetX - positions[index]) * 0.012;
                velocities[index + 1] += (targetY - positions[index + 1]) * 0.012;
                velocities[index + 2] += (targetZ - positions[index + 2]) * 0.012;

                velocities[index] *= 0.94;
                velocities[index + 1] *= 0.94;
                velocities[index + 2] *= 0.94;

                positions[index] += velocities[index];
                positions[index + 1] += velocities[index + 1];
                positions[index + 2] += velocities[index + 2];
            }

            geometry.attributes.position.needsUpdate = true;

            dust.rotation.y = time * 0.012;
            dust.rotation.z = time * 0.006;

            renderer.render(scene, camera);
        }

        document.addEventListener("visibilitychange", () => {
            if (document.hidden) {
                cancelAnimationFrame(animationFrameId);
            } else {
                animate();
            }
        });

        animate();

        // =====================================
        // RESIZE OPTIMIZATION
        // =====================================

        window.addEventListener("resize", () => {
            const currentWidth = window.innerWidth;
            const currentHeight = window.innerHeight;
            const mobileScreen = currentWidth < 768;

            camera.aspect = currentWidth / currentHeight;
            camera.updateProjectionMatrix();

            renderer.setPixelRatio(
                mobileScreen ? 1 : Math.min(window.devicePixelRatio, 1.5)
            );
            renderer.setSize(currentWidth, currentHeight);
        });
    }

    // =====================================
    // MOBILE NAVIGATION
    // =====================================

    const menuToggle = document.getElementById("menuToggle");
    const navLinks = document.getElementById("navLinks");

    if (menuToggle && navLinks) {
        menuToggle.addEventListener("click", () => {
            const isOpen = navLinks.classList.toggle("active");
            menuToggle.setAttribute("aria-expanded", isOpen);
        });

        navLinks.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", () => {
                navLinks.classList.remove("active");
                menuToggle.setAttribute("aria-expanded", "false");
            });
        });
    }

    // =====================================
    // CURRENT YEAR
    // =====================================

    const currentYear = document.getElementById("currentYear");
    if (currentYear) {
        currentYear.textContent = new Date().getFullYear();
    }

    // =====================================
    // EMI CALCULATOR
    // =====================================

    const amountSlider = document.getElementById("loanAmount");
    const rateSlider = document.getElementById("interestRate");
    const tenureSlider = document.getElementById("loanTenure");

    const formatINR = (value) => {
        return "₹" + Math.round(value).toLocaleString("en-IN");
    };

    function calculateEMI() {
        if (!amountSlider || !rateSlider || !tenureSlider) return;

        const principal = Number(amountSlider.value);
        const annualRate = Number(rateSlider.value);
        const years = Number(tenureSlider.value);

        const monthlyRate = annualRate / 12 / 100;
        const months = years * 12;

        let emi;

        if (monthlyRate === 0) {
            emi = principal / months;
        } else {
            const factor = Math.pow(1 + monthlyRate, months);
            emi = (principal * monthlyRate * factor) / (factor - 1);
        }

        const totalPayment = emi * months;
        const totalInterest = totalPayment - principal;

        document.getElementById("loanAmountValue").textContent = formatINR(principal);
        document.getElementById("interestRateValue").textContent = annualRate.toFixed(1) + "%";
        document.getElementById("loanTenureValue").textContent = years + (years === 1 ? " Year" : " Years");
        document.getElementById("emiResult").textContent = formatINR(emi);
        document.getElementById("principalResult").textContent = formatINR(principal);
        document.getElementById("interestResult").textContent = formatINR(totalInterest);
        document.getElementById("totalResult").textContent = formatINR(totalPayment);
    }

    if (amountSlider && rateSlider && tenureSlider) {
        amountSlider.addEventListener("input", calculateEMI);
        rateSlider.addEventListener("input", calculateEMI);
        tenureSlider.addEventListener("input", calculateEMI);
        calculateEMI();
    }

    // =====================================
    // AUTO-SELECT LOAN CATEGORY ON CLICK
    // =====================================

    const loanSelect = document.getElementById("loanCategory");

    document.querySelectorAll("[data-loan]").forEach((trigger) => {
        trigger.addEventListener("click", () => {
            const chosenLoan = trigger.getAttribute("data-loan");
            if (loanSelect && chosenLoan) {
                loanSelect.value = chosenLoan;
            }
        });
    });

    // =====================================
    // ENQUIRY FORM SUBMISSION
    // =====================================

    const enquiryForm = document.getElementById("enquiryForm");
    const formFeedback = document.getElementById("formFeedback");

    if (enquiryForm && formFeedback) {
        enquiryForm.addEventListener("submit", (event) => {
            event.preventDefault();

            const name = document.getElementById("fullName").value.trim();
            const loanType = loanSelect ? loanSelect.value : "Loan";

            formFeedback.textContent = `Thank you, ${name}! Your ${loanType} enquiry has been recorded. A CREDPIN representative will contact you shortly.`;
            enquiryForm.reset();
        });
    }

});